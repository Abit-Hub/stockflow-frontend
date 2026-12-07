import { describe, expect, it } from "vitest";
import { countLines, varianceText } from "@/lib/stockCount";

describe("stock count entry", () => {
  const row = (productId: string, packsPerCarton: number | null, cartons: string, loose: string) => ({ productId, packsPerCarton, cartons, loose });

  it("turns cartons and loose packs into packs, and skips sizes left blank", () => {
    expect(countLines([row("a", 100, "10", "5"), row("b", 60, "", ""), row("c", 60, "2", "")])).toEqual([
      { productId: "a", packs: 1005 },
      { productId: "c", packs: 120 },
    ]);
  });
  it("a typed 0 is a count of nothing, not a skipped size", () => expect(countLines([row("a", 100, "0", "")])).toEqual([{ productId: "a", packs: 0 }]));
  it("a size sold only in packs counts loose packs as they are", () => expect(countLines([row("a", null, "3", "4")])).toEqual([{ productId: "a", packs: 7 }]));
  it("words the difference", () => expect([varianceText(0), varianceText(-5), varianceText(12)]).toEqual(["Matches", "5 short", "12 over"]));
});
