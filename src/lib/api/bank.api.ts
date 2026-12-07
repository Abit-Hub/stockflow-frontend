import { apiClient } from "./client";

export interface OpenTransfer {
  id: string;
  customerId: string;
  customerName: string;
  amount: number;
  /** The day it was recorded, YYYY-MM-DD */
  date: string;
  method: "TRANSFER" | "POS";
  repName: string;
}
export interface Suggestion {
  entryIds: string[];
  customerName: string;
  /** What those transfers add up to */
  amount: number;
  /** Bank line minus the transfers: a small amount is usually a charge */
  difference: number;
  reason: "exact" | "sum" | "with-charge";
  score: number;
}
export interface StatementLine {
  amount: number;
  narration?: string;
}
export interface MatchedLine extends StatementLine {
  index: number;
  suggestions: Suggestion[];
}

export const bankApi = {
  unconfirmed: async (): Promise<OpenTransfer[]> => {
    const { data } = await apiClient.get<{ data: { transfers: OpenTransfer[] } }>("/bank/unconfirmed");
    return data.data.transfers;
  },
  /** Suggestions only. Nothing is ticked. */
  match: async (lines: StatementLine[]): Promise<{ open: number; lines: MatchedLine[] }> => {
    const { data } = await apiClient.post<{ data: { open: number; lines: MatchedLine[] } }>("/bank/match", { lines }, { timeout: 60_000 });
    return data.data;
  },
  confirm: async (entryIds: string[], confirmed = true): Promise<{ changed: number; alreadyDone: number }> => {
    const { data } = await apiClient.post<{ data: { changed: number; alreadyDone: number } }>("/bank/confirm", { entryIds, confirmed });
    return data.data;
  },
};
