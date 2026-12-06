import type { ExpenseCategory, LedgerPage, LedgerSize } from "@/lib/api/intake.api";

/** What the review form holds: text boxes, so a person can clear one and type again. */
export interface EditLine {
  size: LedgerSize;
  loadedCartons: string;
  loadedLoose: string;
  returnedCartons: string;
  returnedLoose: string;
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
export interface EditPage {
  date: string;
  dateUncertain: boolean;
  lines: EditLine[];
  expenses: EditExpense[];
  bookTotals: LedgerPage["bookTotals"];
}

const text = (n: number) => (n === 0 ? "" : String(n));

export function toEdit(page: LedgerPage): EditPage {
  return {
    date: page.date,
    dateUncertain: page.dateUncertain,
    bookTotals: page.bookTotals,
    lines: page.lines.map((l) => ({
      size: l.size,
      loadedCartons: text(l.loaded.cartons),
      loadedLoose: text(l.loaded.loosePacks),
      returnedCartons: text(l.returned.cartons),
      returnedLoose: text(l.returned.loosePacks),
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
    lines: e.lines.map((l) => ({
      size: l.size,
      loaded: { cartons: count(l.loadedCartons), loosePacks: count(l.loadedLoose) },
      returned: { cartons: count(l.returnedCartons), loosePacks: count(l.returnedLoose) },
      unclear: l.unclear,
      rawText: l.rawText,
    })),
    expenses: e.expenses.map((x) => ({ item: x.item.trim() || "UNCLEAR", amount: count(x.amount), unclear: x.unclear })),
  };
}

export const emptyLine = (size: LedgerSize): EditLine => ({ size, loadedCartons: "", loadedLoose: "", returnedCartons: "", returnedLoose: "", unclear: false, rawText: "" });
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
