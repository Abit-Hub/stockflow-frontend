import { describe, expect, it } from "vitest";
import type { LedgerPage } from "@/lib/api/intake.api";
import { aliasesFor, categoriesFor, count, entryMoneyProblems, incompleteEntries, rowNeedsLook, savingBlockedFor, toEdit, toEntries, toPage, unsettledFirst } from "@/lib/ledgerPage";
import type { NameMatch } from "@/lib/api/intake.api";

const read: LedgerPage = {
  date: "2026-12-01",
  dateUncertain: false,
  lines: [{ size: "15g", loaded: { cartons: 10, loosePacks: 0 }, returned: { cartons: 2, loosePacks: 5 }, soldWritten: null, unclear: true, rawText: "15g 10 ctn 2 ret" }],
  expenses: [{ item: "Fuel", amount: 5000, unclear: false }, { item: "UNCLEAR", amount: 700, unclear: true }],
  bookTotals: { sales: 161_000, expenses: null, net: null },
  entries: [],
  cash: null,
  totalCash: null,
  bankDeposits: [],
  officeItems: [],
  laterPayments: [],
};

describe("ledger page editing", () => {
  it("shows zeros as empty boxes and an unreadable expense word as a blank to fill in", () => {
    const e = toEdit(read);
    expect(e.lines[0]).toMatchObject({ loadedCartons: "10", loadedLoose: "", returnedCartons: "2", returnedLoose: "5" });
    expect(e.expenses.map((x) => x.item)).toEqual(["Fuel", ""]);
    expect(e.expenses[1].unclear).toBe(true);
  });

  it("round-trips what a person did not change", () => {
    expect(toPage(toEdit({ ...read, expenses: [read.expenses[0]] }))).toEqual({ ...read, expenses: [read.expenses[0]] });
  });

  it("an expense left blank goes back as UNCLEAR so the server refuses it", () => {
    expect(toPage(toEdit(read)).expenses[1]).toEqual({ item: "UNCLEAR", amount: 700, unclear: true });
  });

  it("reads numbers the way people type them", () => {
    expect([count(""), count("12"), count(" 1,200 "), count("-4"), count("abc"), count("3.9")]).toEqual([0, 12, 1200, 0, 0, 3]);
  });

  it("sends categories only when one was chosen, leaving the rest to the server", () => {
    const e = toEdit(read);
    expect(categoriesFor(e)).toBeUndefined();
    e.expenses[0].category = "FUEL";
    expect(categoriesFor(e)).toEqual(["FUEL", null]);
  });

  it("only the owner can save a past day; a manager can save today", () => {
    expect(savingBlockedFor("OWNER", "2026-12-01", "2026-12-06")).toBeNull();
    expect(savingBlockedFor("MANAGER", "2026-12-01", "2026-12-06")).toContain("owner");
    expect(savingBlockedFor("MANAGER", "2026-12-06", "2026-12-06")).toBeNull();
  });
});

describe("the page's Sold column", () => {
  it("is kept through editing, so the check still has it", () => {
    const withSold: LedgerPage = { ...read, expenses: [], lines: [{ ...read.lines[0], soldWritten: { cartons: 8, loosePacks: 0 } }] };
    const e = toEdit(withSold);
    e.lines[0].returnedCartons = "2";
    expect(toPage(e).lines[0].soldWritten).toEqual({ cartons: 8, loosePacks: 0 });
  });
});

describe("customers named on the page", () => {
  const entry = (over: object) => ({ section: "transfer" as const, customerName: "Wincare", amount: 100_000, items: [], ticked: false, crossedOut: false, unclear: false, ...over });
  const withEntries = (...e: object[]): LedgerPage => ({ ...read, expenses: [], entries: e.map(entry) });
  const matches: NameMatch[] = [
    { name: "Wincare", status: "matched", customerId: "c1", candidates: [] },
    { name: "Nurse Susy", status: "likely", candidates: [{ id: "c2", name: "Nurse Sussy", score: 0.9 }] },
    { name: "Linda DSC", status: "none", candidates: [] },
  ];
  const prices = { "15g": { packsPerCarton: 100, packPrice: 202 }, "50g": { packsPerCarton: 60, packPrice: 470 } };

  it("an exact match is settled, a close one waits for a person, a stranger needs adding", () => {
    const e = toEdit(withEntries({}, { customerName: "nurse susy" }, { customerName: "Linda DSC" }), matches);
    expect(e.entries.map((x) => x.customerId)).toEqual(["c1", "", ""]);
    expect(e.entries[1].candidates.map((c) => c.id)).toEqual(["c2"]);
    expect(incompleteEntries(e).map((x) => x.customerName)).toEqual(["nurse susy", "Linda DSC"]);
  });

  it("struck-through lines need nothing and are not sent; an entry with no amount is unfinished", () => {
    const e = toEdit(withEntries({ crossedOut: true, customerName: "Nobody" }, { amount: 0 }), matches);
    expect(incompleteEntries(e).map((x) => x.customerName)).toEqual(["Wincare"]);
    expect(toEntries(e, prices, {})).toEqual([]);
  });

  it("sends who bought, how they paid, and what they took in packs", () => {
    const e = toEdit(withEntries({ section: "cash", items: [{ size: "15g", cartons: 1, loosePacks: 5 }, { size: "50g", cartons: 1, loosePacks: 0 }, { size: "25g", cartons: 3, loosePacks: 0 }] }, { section: "credit", amount: 20_000, customerName: "Wincare" }), matches);
    expect(toEntries(e, prices, { "15g": "p15", "50g": "p50" })).toEqual([
      { customerId: "c1", method: "CASH", amount: 100_000, lines: [{ productId: "p15", packs: 105 }, { productId: "p50", packs: 60 }] }, // 25g is not in stock, so it is left out
      { customerId: "c1", method: "CREDIT", amount: 20_000 },
    ]);
  });

  it("remembers a spelling only when it differs from the saved name", () => {
    const e = toEdit(withEntries({}, { customerName: "Wincare Pharm" }, { customerName: "wincare pharm" }), [{ name: "Wincare", status: "matched", customerId: "c1", candidates: [] }, { name: "Wincare Pharm", status: "matched", customerId: "c1", candidates: [] }, { name: "wincare pharm", status: "matched", customerId: "c1", candidates: [] }]);
    expect(aliasesFor(e, () => "Wincare")).toEqual([{ customerId: "c1", alias: "Wincare Pharm" }]);
  });

  it("a POS line goes to the server as a POS payment", () => {
    const e = toEdit(withEntries({ section: "pos", amount: 30_000 }), matches);
    expect(toEntries(e, prices, {})[0]).toMatchObject({ method: "POS", amount: 30_000 });
  });

  it("entries go back to the checker as they were edited", () => {
    const e = toEdit(withEntries({}), matches);
    e.entries[0].amount = "90,000";
    expect(toPage(e).entries[0]).toMatchObject({ customerName: "Wincare", amount: 90_000, section: "transfer" });
  });

  it("named cash or transfer above what was collected is a problem; the default cash is what is left", () => {
    expect(entryMoneyProblems({ cash: 50_000, transfer: 100_000, credit: 20_000 }, 297_900, { cash: "", transfer: "" })).toEqual([]); // cash 177,900 left
    expect(entryMoneyProblems({ cash: 200_000, transfer: 100_000, credit: 20_000 }, 297_900, { cash: "", transfer: "" })).toHaveLength(1);
    expect(entryMoneyProblems({ cash: 0, transfer: 100_000, credit: 0 }, 297_900, { cash: "", transfer: "50,000" })).toHaveLength(1);
    // card payments count with transfers
    expect(entryMoneyProblems({ cash: 0, transfer: 60_000, pos: 30_000, credit: 0 }, 297_900, { cash: "", transfer: "90,000" })).toEqual([]);
    expect(entryMoneyProblems({ cash: 0, transfer: 60_000, pos: 40_000, credit: 0 }, 297_900, { cash: "", transfer: "90,000" })).toHaveLength(1);
  });
});

describe("which rows to open and which lines to show first", () => {
  const row = () => toEdit({ ...read, expenses: [] }).lines[0];

  it("opens a row the reader was unsure of, one with no product, or one a check names; leaves the rest as one line", () => {
    const sure = { ...row(), unclear: false };
    expect(rowNeedsLook(sure, [], true)).toBe(false);
    expect(rowNeedsLook({ ...sure, unclear: true }, [], true)).toBe(true);
    expect(rowNeedsLook(sure, [], false)).toBe(true);
    expect(rowNeedsLook(sure, ["15g: the page says 600 packs sold but loaded minus returned is 650."], true)).toBe(true);
    expect(rowNeedsLook(sure, ["50g: row hard to read"], true)).toBe(false);
    // an unconfirmed price is about the size, not this row's numbers
    expect(rowNeedsLook(sure, ["15g: price ₦202 per pack is not confirmed, so sales may be wrong."], true)).toBe(false);
  });

  it("puts lines still to settle first, struck-through ones last", () => {
    const rows = [{ id: "a", customerId: "c1" }, { id: "b", customerId: "" }, { id: "c", customerId: "", crossedOut: true }, { id: "d", customerId: "" }];
    expect(unsettledFirst(rows).map((r) => r.id)).toEqual(["b", "d", "a", "c"]);
  });
});
