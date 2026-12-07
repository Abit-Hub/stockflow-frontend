import { apiClient } from "./client";

export interface CountRow {
  productId: string;
  name: string;
  counted: number;
  /** What the last count said */
  previous: number;
  /** Made since the last count */
  produced: number;
  /** Loaded onto vehicles minus what came back, since the last count */
  takenOut: number;
  expected: number;
  /** Counted minus expected: negative means fewer in the store than the books say */
  variance: number;
}
export interface StockCount {
  id: string;
  date: string;
  note: string | null;
  /** The first count at a place is the starting stock: there is nothing to compare it with */
  opening: boolean;
  since?: string;
  location: { id: string; name: string };
  lines: { productId: string; packs: number; product: { id: string; name: string } }[];
  rows: CountRow[];
}

export const stockCountApi = {
  list: async (): Promise<StockCount[]> => {
    const { data } = await apiClient.get<{ data: { checkpoints: StockCount[] } }>("/stock-checkpoints");
    return data.data.checkpoints;
  },
  create: async (input: { date: string; note?: string; lines: { productId: string; packs: number }[] }): Promise<void> => {
    await apiClient.post("/stock-checkpoints", input);
  },
};
