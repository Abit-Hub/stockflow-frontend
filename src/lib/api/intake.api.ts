import { apiClient } from "./client";
import type { Dispatch } from "@/types";

export const LEDGER_SIZES = ["15g", "25g", "50g", "100g", "200g", "500g"] as const;
export type LedgerSize = (typeof LEDGER_SIZES)[number];

export const EXPENSE_CATEGORIES = ["FUEL", "VEHICLE_REPAIR", "OFFICE", "LABOUR", "OTHER"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const EXPENSE_LABELS: Record<ExpenseCategory, string> = {
  FUEL: "Fuel",
  VEHICLE_REPAIR: "Vehicle repair",
  OFFICE: "Office",
  LABOUR: "Labour",
  OTHER: "Other",
};

export interface Qty {
  cartons: number;
  loosePacks: number;
}
export interface LedgerLine {
  size: LedgerSize;
  loaded: Qty;
  returned: Qty;
  unclear: boolean;
  rawText: string;
}
export interface LedgerExpense {
  item: string;
  amount: number;
  unclear: boolean;
}
/** One handwritten page, as read by the server and as sent back after a person has looked at it. */
export interface LedgerPage {
  date: string;
  dateUncertain: boolean;
  lines: LedgerLine[];
  expenses: LedgerExpense[];
  bookTotals: { sales: number | null; expenses: number | null; net: number | null };
}
export interface LedgerCheck {
  packsSold: Partial<Record<LedgerSize, number>>;
  sales: number;
  expenses: number;
  net: number;
  /** Everything to look at twice */
  flags: string[];
  /** Flags that stop the page being saved however sure the person is */
  blocking: string[];
}
export type Prices = Partial<Record<LedgerSize, { packsPerCarton: number; packPrice: number; confirmed?: boolean }>>;

export interface ReadResult {
  extraction: LedgerPage;
  check: LedgerCheck;
  prices: Prices;
}

export interface SaveLedgerPage {
  page: LedgerPage;
  clientId: string;
  repName: string;
  vehicle?: string;
  area?: string;
  cashCollected?: number;
  transferCollected?: number;
  /** Goods left with customers to pay later. Owner or manager only. */
  credits?: { customerId: string; amount: number }[];
  /** One per expense, in order; null lets the server guess from the word */
  expenseCategories?: (ExpenseCategory | null)[];
  acknowledgeFlags: boolean;
}

export const intakeApi = {
  /** The server reads the page with AI. This can take up to a minute. */
  read: async (image: { mimeType: string; imageBase64: string }): Promise<ReadResult> => {
    const { data } = await apiClient.post<{ data: ReadResult }>("/intake/ledger-page", image, { timeout: 90_000 });
    return data.data;
  },
  /** Re-run the checks on a page a person has changed. Saves nothing. */
  check: async (page: LedgerPage, signal?: AbortSignal): Promise<{ check: LedgerCheck; prices: Prices }> => {
    const { data } = await apiClient.post<{ data: { check: LedgerCheck; prices: Prices } }>("/intake/ledger-page/check", { page }, { signal });
    return data.data;
  },
  save: async (body: SaveLedgerPage): Promise<{ dispatch: Dispatch; check: LedgerCheck; alreadySaved: boolean }> => {
    const r = await apiClient.post<{ data: { dispatch: Dispatch; check: LedgerCheck } }>("/intake/ledger-page/save", body, { timeout: 60_000 });
    return { ...r.data.data, alreadySaved: r.status === 200 };
  },
};
