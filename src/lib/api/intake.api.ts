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
  /** The figure in the page's Sold column for this row, when it has one */
  soldWritten: Qty | null;
  unclear: boolean;
  rawText: string;
}
export interface LedgerExpense {
  item: string;
  amount: number;
  unclear: boolean;
}
export type EntrySection = "credit" | "transfer" | "cash" | "sale" | "pos";
export interface EntryItem {
  size: LedgerSize;
  cartons: number;
  loosePacks: number;
}
/** A customer named on the page, under Credit, Transfer or Cash. */
export interface LedgerEntry {
  section: EntrySection;
  customerName: string;
  amount: number;
  items: EntryItem[];
  /** A tick beside a transfer: seen in the bank */
  ticked: boolean;
  crossedOut: boolean;
  unclear: boolean;
}
export interface LaterPayment {
  customerName: string;
  amount: number;
  /** YYYY-MM-DD, or empty when the page has no date */
  date: string;
}
/** One handwritten page, as read by the server and as sent back after a person has looked at it. */
export interface LedgerPage {
  date: string;
  dateUncertain: boolean;
  lines: LedgerLine[];
  expenses: LedgerExpense[];
  bookTotals: { sales: number | null; expenses: number | null; net: number | null };
  entries: LedgerEntry[];
  cash: number | null;
  totalCash: number | null;
  bankDeposits: { label: string; amount: number }[];
  officeItems: (EntryItem & { amount: number | null })[];
  laterPayments: LaterPayment[];
}
export interface LedgerCheck {
  packsSold: Partial<Record<LedgerSize, number>>;
  sales: number;
  expenses: number;
  net: number;
  /** What the named lines add up to, by how they paid */
  named: { cash: number; transfer: number; pos: number; credit: number };
  /** Everything to look at twice */
  flags: string[];
  /** Flags that stop the page being saved however sure the person is */
  blocking: string[];
}
export type Prices = Partial<Record<LedgerSize, { packsPerCarton: number; packPrice: number; confirmed?: boolean }>>;

export interface NameMatch {
  name: string;
  /** matched: same name or a saved spelling. likely: close, a person confirms. none: nobody close. */
  status: "matched" | "likely" | "none";
  customerId?: string;
  candidates: { id: string; name: string; score: number }[];
}

export interface ReadResult {
  readId: string;
  extraction: LedgerPage;
  check: LedgerCheck;
  prices: Prices;
  /** Size to product id, for the items a customer took */
  productIds: Partial<Record<LedgerSize, string>>;
  /** Empty for cashiers, who do not handle customers */
  matches: NameMatch[];
  /** Things the server corrected while reading, for a person to confirm */
  notes: string[];
}

export type EntryMethod = "CASH" | "TRANSFER" | "CREDIT" | "POS";
export interface SaveEntry {
  customerId: string;
  method: EntryMethod;
  amount: number;
  lines?: { productId: string; packs: number }[];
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
  /** Who bought and how they paid. Replaces `credits`. Owner or manager only. */
  entries?: SaveEntry[];
  /** Other spellings of a customer seen on this page, remembered for next time */
  aliases?: { customerId: string; alias: string }[];
  /** Payments written beside an older credit. Owner only. */
  laterPayments?: { customerId: string; amount: number; date: string; method: "CASH" | "TRANSFER" | "POS" }[];
  readId?: string;
  /** One per expense, in order; null lets the server guess from the word */
  expenseCategories?: (ExpenseCategory | null)[];
  acknowledgeFlags: boolean;
}

export const intakeApi = {
  /** The server reads the page with AI. This can take up to a minute. */
  read: async (images: { mimeType: string; imageBase64: string }[]): Promise<ReadResult> => {
    const { data } = await apiClient.post<{ data: ReadResult }>("/intake/ledger-page", { images }, { timeout: 120_000 });
    return data.data;
  },
  /** Re-run the checks on a page a person has changed. Saves nothing. */
  check: async (page: LedgerPage, signal?: AbortSignal): Promise<{ check: LedgerCheck; prices: Prices }> => {
    const { data } = await apiClient.post<{ data: { check: LedgerCheck; prices: Prices } }>("/intake/ledger-page/check", { page }, { signal });
    return data.data;
  },
  save: async (body: SaveLedgerPage): Promise<{ dispatch: Dispatch; check: LedgerCheck; warnings: string[]; alreadySaved: boolean }> => {
    const r = await apiClient.post<{ data: { dispatch: Dispatch; check: LedgerCheck; warnings: string[] } }>("/intake/ledger-page/save", body, { timeout: 60_000 });
    return { ...r.data.data, alreadySaved: r.status === 200 };
  },
};
