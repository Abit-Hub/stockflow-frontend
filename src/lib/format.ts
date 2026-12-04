import { format } from "date-fns";

/**
 * One place for how StockFlow prints money, dates and enum names.
 * Pages must not define their own copies.
 */

export const NAIRA = "₦"; // ₦

/**
 * Money policy: whole naira shows no decimals (₦1,250), anything with kobo
 * shows both (₦1,250.50). Accepts numbers or the strings the API returns for decimals.
 */
export function formatNaira(amount: number | string | null | undefined): string {
  const n = Number(amount ?? 0);
  if (!Number.isFinite(n)) return `${NAIRA}0`;
  const whole = Math.abs(n * 100 - Math.round(n) * 100) < 0.5;
  const body = Math.abs(n).toLocaleString("en-NG", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  });
  return `${n < 0 ? "-" : ""}${NAIRA}${body}`;
}

export function formatNumber(n: number | string | null | undefined): string {
  const v = Number(n ?? 0);
  return Number.isFinite(v) ? v.toLocaleString("en-NG") : "0";
}

const toDate = (d: string | number | Date) => (d instanceof Date ? d : new Date(d));

/** 12 Dec 2026 */
export const formatDate = (d: string | number | Date): string => format(toDate(d), "d MMM yyyy");

/** 12 Dec 2026, 2:30 pm */
export const formatDateTime = (d: string | number | Date): string =>
  format(toDate(d), "d MMM yyyy, h:mm aaa");

/** How a stock count reads: "12 ctn + 8 pks" for carton products, a plain number otherwise. */
export function formatStock(packs: number, packsPerCarton?: number | null): string {
  if (!packsPerCarton || packsPerCarton < 1) return formatNumber(packs);
  const cartons = Math.floor(packs / packsPerCarton);
  const loose = packs % packsPerCarton;
  if (cartons === 0) return `${loose} pks`;
  if (loose === 0) return `${formatNumber(cartons)} ctn`;
  return `${formatNumber(cartons)} ctn + ${loose} pks`;
}

/** 2:30 pm */
export const formatTime = (d: string | number | Date): string => format(toDate(d), "h:mm aaa");

/** pluralize(1, "item") -> "1 item", pluralize(3, "item") -> "3 items" */
export function pluralize(n: number, singular: string, plural = `${singular}s`): string {
  return `${formatNumber(n)} ${n === 1 ? singular : plural}`;
}

/* ---- Names people use, not enum values ---- */

export type Role = "OWNER" | "MANAGER" | "TECHNICIAN";
export const ROLE_LABELS: Record<Role, string> = {
  OWNER: "Owner",
  MANAGER: "Manager",
  TECHNICIAN: "Cashier",
};
export const ROLE_HINTS: Record<Role, string> = {
  OWNER: "Full access, including staff and settings",
  MANAGER: "Sells, manages stock, sees costs and sales history",
  TECHNICIAN: "Sells and looks up prices and stock",
};

export type PaymentMethod = "CASH" | "TRANSFER" | "POS" | "CREDIT";
export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  CASH: "Cash",
  TRANSFER: "Bank transfer",
  POS: "Card machine",
  CREDIT: "On credit",
};
/** The ways money can actually be received (credit is the absence of money). */
export const RECEIPT_METHODS = ["CASH", "TRANSFER", "POS"] as const;

export type StockLogType = "IN" | "OUT" | "ADJUSTMENT" | "TRANSFER";
export const STOCK_TYPE_LABELS: Record<StockLogType, string> = {
  IN: "Stock in",
  OUT: "Stock out",
  ADJUSTMENT: "Stock count",
  TRANSFER: "Transfer",
};

/** Label for a value that might be an unknown enum: falls back to the raw text. */
export function label<T extends string>(map: Record<T, string>, key: string): string {
  return (map as Record<string, string>)[key] ?? key;
}
