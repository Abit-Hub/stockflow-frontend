import type { EntryItem, EntryMethod, EntrySection, ExpenseCategory, LedgerPage, LedgerSize, NameMatch, Prices, SaveEntry } from "@/lib/api/intake.api";

/** What the review form holds: text boxes, so a person can clear one and type again. */
export interface EditLine {
  size: LedgerSize;
  loadedCartons: string;
  loadedLoose: string;
  returnedCartons: string;
  returnedLoose: string;
  /** What the page's Sold column says; kept so the sums can be checked against it */
  soldWritten: LedgerPage["lines"][number]["soldWritten"];
  unclear: boolean;
  rawText: string;
}
export interface EditExpense {
  item: string;
  amount: string;
  unclear: boolean;
  /** "" lets the server guess from the word */
  category: ExpenseCategory | "";
}
/** A customer named on the page, with who they turned out to be. */
export interface EditEntry {
  key: string;
  section: EntrySection;
  customerName: string;
  amount: string;
  items: EntryItem[];
  ticked: boolean;
  /** Struck through in the book: left out unless a person says otherwise */
  crossedOut: boolean;
  unclear: boolean;
  /** "" until a person (or an exact match) has settled who this is */
  customerId: string;
  candidates: NameMatch["candidates"];
}
export interface EditPayment {
  key: string;
  customerName: string;
  amount: string;
  date: string;
  method: "CASH" | "TRANSFER" | "POS";
  customerId: string;
  candidates: NameMatch["candidates"];
}
export interface EditPage {
  date: string;
  dateUncertain: boolean;
  lines: EditLine[];
  expenses: EditExpense[];
  bookTotals: LedgerPage["bookTotals"];
  entries: EditEntry[];
  laterPayments: EditPayment[];
  /** Read-only: what else the page says */
  cash: number | null;
  totalCash: number | null;
  bankDeposits: LedgerPage["bankDeposits"];
  officeItems: LedgerPage["officeItems"];
}

const text = (n: number) => (n === 0 ? "" : String(n));

let keys = 0;
const nextKey = () => `e${++keys}`;
const norm = (s: string) => s.trim().toLowerCase();

function resolve(name: string, matches: NameMatch[]): { customerId: string; candidates: NameMatch["candidates"] } {
  const m = matches.find((x) => norm(x.name) === norm(name));
  if (!m) return { customerId: "", candidates: [] };
  if (m.status === "matched" && m.customerId) return { customerId: m.customerId, candidates: [] };
  return { customerId: "", candidates: m.status === "likely" ? m.candidates : [] };
}

export function toEdit(page: LedgerPage, matches: NameMatch[] = []): EditPage {
  return {
    date: page.date,
    dateUncertain: page.dateUncertain,
    bookTotals: page.bookTotals,
    cash: page.cash,
    totalCash: page.totalCash,
    bankDeposits: page.bankDeposits,
    officeItems: page.officeItems,
    entries: page.entries.map((e) => ({
      key: nextKey(), section: e.section, customerName: e.customerName, amount: text(e.amount), items: e.items,
      ticked: e.ticked, crossedOut: e.crossedOut, unclear: e.unclear, ...resolve(e.customerName, matches),
    })),
    laterPayments: page.laterPayments.map((p) => ({
      key: nextKey(), customerName: p.customerName, amount: text(p.amount), date: p.date, method: "CASH" as const, ...resolve(p.customerName, matches),
    })),
    lines: page.lines.map((l) => ({
      size: l.size,
      loadedCartons: text(l.loaded.cartons),
      loadedLoose: text(l.loaded.loosePacks),
      returnedCartons: text(l.returned.cartons),
      returnedLoose: text(l.returned.loosePacks),
      soldWritten: l.soldWritten,
      unclear: l.unclear,
      rawText: l.rawText,
    })),
    expenses: page.expenses.map((e) => ({ item: e.item === "UNCLEAR" ? "" : e.item, amount: text(e.amount), unclear: e.unclear || e.item === "UNCLEAR", category: "" })),
  };
}

/** A whole, non-negative number from a text box. Blank is zero; anything else is zero too, and the checks catch it. */
export const count = (v: string): number => {
  const n = Math.floor(Number(v.replace(/[,\s]/g, "")));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** The page to check or save. An expense with no words is sent as UNCLEAR so the server refuses it. */
export function toPage(e: EditPage): LedgerPage {
  return {
    date: e.date,
    dateUncertain: e.dateUncertain,
    bookTotals: e.bookTotals,
    cash: e.cash,
    totalCash: e.totalCash,
    bankDeposits: e.bankDeposits,
    officeItems: e.officeItems,
    laterPayments: e.laterPayments.map((p) => ({ customerName: p.customerName, amount: count(p.amount), date: p.date })),
    entries: e.entries.map((x) => ({
      section: x.section, customerName: x.customerName, amount: count(x.amount), items: x.items, ticked: x.ticked, crossedOut: x.crossedOut, unclear: x.unclear,
    })),
    lines: e.lines.map((l) => ({
      size: l.size,
      loaded: { cartons: count(l.loadedCartons), loosePacks: count(l.loadedLoose) },
      returned: { cartons: count(l.returnedCartons), loosePacks: count(l.returnedLoose) },
      soldWritten: l.soldWritten,
      unclear: l.unclear,
      rawText: l.rawText,
    })),
    expenses: e.expenses.map((x) => ({ item: x.item.trim() || "UNCLEAR", amount: count(x.amount), unclear: x.unclear })),
  };
}

export const emptyLine = (size: LedgerSize): EditLine => ({ size, loadedCartons: "", loadedLoose: "", returnedCartons: "", returnedLoose: "", soldWritten: null, unclear: false, rawText: "" });
export const emptyExpense = (): EditExpense => ({ item: "", amount: "", unclear: false, category: "" });

/** Past days are the owner's to back-fill; today's page is daily work for owners and managers. */
export function savingBlockedFor(role: string | undefined, date: string, today: string): string | null {
  if (date && date < today && role !== "OWNER") return "Only the owner can back-fill a past day. Ask the owner to save this page.";
  return null;
}

/** Sent only when at least one expense has a category chosen; the rest are guessed by the server. */
export function categoriesFor(e: EditPage): (ExpenseCategory | null)[] | undefined {
  return e.expenses.some((x) => x.category) ? e.expenses.map((x) => x.category || null) : undefined;
}

export const methodOf = (s: EntrySection): EntryMethod => (s === "credit" ? "CREDIT" : s === "transfer" ? "TRANSFER" : s === "pos" ? "POS" : "CASH");

/** The lines a person has to settle before saving: someone still unidentified, or no amount. Struck-through lines are left out. */
export const incompleteEntries = (e: EditPage) => e.entries.filter((x) => !x.crossedOut && (x.customerId === "" || count(x.amount) <= 0));
export const incompletePayments = (e: EditPage) => e.laterPayments.filter((p) => p.customerId === "" || count(p.amount) <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(p.date));

/** What goes to the server: one entry per live line, with what the customer took when the page lists it. */
export function toEntries(e: EditPage, prices: Prices, productIds: Partial<Record<LedgerSize, string>>): SaveEntry[] {
  return e.entries
    .filter((x) => !x.crossedOut && x.customerId && count(x.amount) > 0)
    .map((x) => {
      const lines = new Map<string, number>();
      for (const it of x.items) {
        const productId = productIds[it.size];
        const per = prices[it.size]?.packsPerCarton;
        const packs = per ? it.cartons * per + it.loosePacks : 0;
        if (productId && packs > 0) lines.set(productId, (lines.get(productId) ?? 0) + packs);
      }
      return {
        customerId: x.customerId,
        method: methodOf(x.section),
        amount: count(x.amount),
        ...(lines.size > 0 ? { lines: [...lines].map(([productId, packs]) => ({ productId, packs })) } : {}),
      };
    });
}

/** Another spelling of a customer, to remember: only where the book's name differs from the saved one. */
export function aliasesFor(e: EditPage, nameOf: (id: string) => string | undefined): { customerId: string; alias: string }[] {
  const seen = new Set<string>();
  const out: { customerId: string; alias: string }[] = [];
  for (const x of [...e.entries.filter((v) => !v.crossedOut), ...e.laterPayments]) {
    const saved = x.customerId ? nameOf(x.customerId) : undefined;
    const written = x.customerName.trim();
    if (!saved || written.length < 2 || norm(saved) === norm(written)) continue;
    const k = `${x.customerId}|${norm(written)}`;
    if (!seen.has(k)) {
      seen.add(k);
      out.push({ customerId: x.customerId, alias: written });
    }
  }
  return out;
}

/** Named money that cannot be true given what was collected. Cash and transfer are what was typed, or worked out from the page. */
export function entryMoneyProblems(named: { cash: number; transfer: number; pos?: number; credit: number }, sales: number, typed: { cash: string; transfer: string }): string[] {
  // Card (POS) payments reach the account like transfers, so they are counted with them
  const account = named.transfer + (named.pos ?? 0);
  const transfer = typed.transfer.trim() ? count(typed.transfer) : account;
  const cash = typed.cash.trim() ? count(typed.cash) : Math.max(0, sales - transfer - named.credit);
  const out: string[] = [];
  if (named.cash > cash) out.push(`Customers named as paying cash add up to more than the cash collected (${named.cash.toLocaleString()} against ${cash.toLocaleString()}).`);
  if (account > transfer) out.push(`Customers named as paying by transfer or POS add up to more than the transfer and POS collected (${account.toLocaleString()} against ${transfer.toLocaleString()}).`);
  return out;
}

/** A row a person should open and look at: the reader was unsure, there is no product to price it, or a check names its size. */
export function rowNeedsLook(line: EditLine, flags: string[], hasPrice: boolean): boolean {
  if (line.unclear || !hasPrice) return true;
  return flags.some((f) => f.startsWith(`${line.size}:`) && !f.includes("not confirmed"));
}

/** Lines still to settle come first, so the work is at the top. */
export const unsettledFirst = <T extends { customerId: string; crossedOut?: boolean }>(rows: T[]): T[] =>
  [...rows].sort((a, b) => Number(a.customerId !== "" || !!a.crossedOut) - Number(b.customerId !== "" || !!b.crossedOut));

const REP_KEY = "stockflow.ledger.rep";
/** The rep's name carries over from the last page, so a run of pages does not retype it. */
export const rememberedRep = (): string => {
  try {
    return typeof window === "undefined" ? "" : (window.localStorage.getItem(REP_KEY) ?? "");
  } catch {
    return "";
  }
};
export const rememberRep = (name: string) => {
  try {
    window.localStorage.setItem(REP_KEY, name);
  } catch {
    /* private mode: nothing to remember */
  }
};
