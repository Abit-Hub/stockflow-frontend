import { count } from "@/lib/ledgerPage";

export interface CountInput {
  productId: string;
  packsPerCarton: number | null;
  cartons: string;
  loose: string;
}

/** A line left blank was not counted. A 0 typed in is a count of nothing in the store. */
export function countLines(inputs: CountInput[]): { productId: string; packs: number }[] {
  return inputs
    .filter((i) => i.cartons.trim() !== "" || i.loose.trim() !== "")
    .map((i) => ({ productId: i.productId, packs: count(i.cartons) * (i.packsPerCarton && i.packsPerCarton > 0 ? i.packsPerCarton : 1) + count(i.loose) }));
}

/** "3 short", "2 over", or nothing when it matches. */
export function varianceText(variance: number): string {
  if (variance === 0) return "Matches";
  return variance < 0 ? `${-variance} short` : `${variance} over`;
}
