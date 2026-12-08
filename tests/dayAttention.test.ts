import { describe, expect, it } from "vitest";
import { dayAttention } from "@/lib/dayAttention";
import type { DaySheet } from "@/types";

const day = (over: Partial<DaySheet> & { short?: number; status?: "OUT" | "RECONCILED" } = {}): DaySheet =>
  ({
    date: "2026-12-01",
    dispatches: [{ id: "d", status: over.status ?? "RECONCILED", totals: { shortfall: over.short !== undefined ? String(over.short) : null } }],
    sizes: [],
    totals: { expected: 0, cashCollected: 0, transferCollected: 0, openDispatches: 0 },
    closed: null,
    expenses: { total: 0, items: [] },
    net: 0,
    ...over,
  }) as unknown as DaySheet;

describe("what on a day needs a person", () => {
  it("is nothing when the day is clean", () => expect(dayAttention(day())).toEqual([]));

  it("names take-outs still out, money short and payments not yet seen in the bank", () => {
    const rows = dayAttention(
      day({ short: 5000, totals: { expected: 0, cashCollected: 0, transferCollected: 0, openDispatches: 2 }, entries: { cash: 0, transfer: 0, pos: 0, credit: 0, unattributedCash: 0, unattributedTransfer: 0, unconfirmedTransfers: 3, unconfirmedAmount: 90_000 } }),
    );
    expect(rows.map((r) => r.text)).toEqual([
      "2 take-outs are still out: enter what came back and settle up",
      "Short by ₦5,000 across the settled take-outs",
      "3 transfer or POS payments are not yet seen in the bank (₦90,000)",
    ]);
    expect(rows[2].href).toBe("/dashboard/bank");
  });

  it("leaves the bank row out where another list already shows it, and says 1 in the singular", () => {
    const d = day({ totals: { expected: 0, cashCollected: 0, transferCollected: 0, openDispatches: 1 }, entries: { cash: 0, transfer: 0, pos: 0, credit: 0, unattributedCash: 0, unattributedTransfer: 0, unconfirmedTransfers: 1, unconfirmedAmount: 10 } });
    expect(dayAttention(d, { unseen: false }).map((r) => r.text)).toEqual(["1 take-out is still out: enter what came back and settle up"]);
    expect(dayAttention(d)[1].text).toContain("1 transfer or POS payment is not yet");
  });

  it("does not call a day short when money is over", () => expect(dayAttention(day({ short: -2000 }))).toEqual([]));
});
