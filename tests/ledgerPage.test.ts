import { describe, expect, it } from "vitest";
import type { LedgerPage } from "@/lib/api/intake.api";
import { categoriesFor, count, savingBlockedFor, toEdit, toPage } from "@/lib/ledgerPage";

const read: LedgerPage = {
  date: "2026-12-01",
  dateUncertain: false,
  lines: [{ size: "15g", loaded: { cartons: 10, loosePacks: 0 }, returned: { cartons: 2, loosePacks: 5 }, unclear: true, rawText: "15g 10 ctn 2 ret" }],
  expenses: [{ item: "Fuel", amount: 5000, unclear: false }, { item: "UNCLEAR", amount: 700, unclear: true }],
  bookTotals: { sales: 161_000, expenses: null, net: null },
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
