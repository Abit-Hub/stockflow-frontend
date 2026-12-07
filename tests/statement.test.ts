import { describe, expect, it } from "vitest";
import { parseStatement } from "@/lib/statement";

describe("reading a pasted bank statement", () => {
  it("takes the amount and the name from each line", () => {
    expect(parseStatement("100,000 TRF FROM WINCARE PHARMACY\n40,000.50 KEN-J")).toEqual([
      { amount: 100_000, narration: "TRF FROM WINCARE PHARMACY" },
      { amount: 40_000.5, narration: "KEN-J" },
    ]);
  });
  it("ignores dates, account and reference numbers, naira signs and blank lines", () => {
    expect(parseStatement("\n12/12/2026  ₦25,000  NIP/0123456789012/Nurse Sussy\n2026-12-03 | 8,500 | Linda\n   \nno amount here")).toEqual([
      { amount: 25_000, narration: "NIP/0123456789012/Nurse Sussy" },
      { amount: 8_500, narration: "Linda" },
    ]);
  });
  it("keeps a line that is only an amount", () => expect(parseStatement("5000")).toEqual([{ amount: 5000 }]));
});
