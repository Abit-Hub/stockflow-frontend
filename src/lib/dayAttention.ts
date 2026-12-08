import { formatNaira } from "@/lib/format";
import type { DaySheet } from "@/types";

export interface AttentionRow {
  text: string;
  href?: string;
}

/**
 * What on a day needs a person: take-outs still out, money short, payments not yet seen in the bank.
 * `unseen: false` leaves the last one out, for a page that already shows it across every day.
 */
export function dayAttention(day: DaySheet, o: { unseen?: boolean } = {}): AttentionRow[] {
  const settled = day.dispatches.filter((d) => d.status === "RECONCILED");
  const short = settled.reduce((n, d) => n + Number(d.totals.shortfall ?? 0), 0);
  const open = day.totals.openDispatches;
  const unseen = day.entries?.unconfirmedTransfers ?? 0;
  const rows: (AttentionRow | false)[] = [
    open > 0 && { text: `${open} take-out${open === 1 ? " is" : "s are"} still out: enter what came back and settle up` },
    short > 0 && { text: `Short by ${formatNaira(short)} across the settled take-outs` },
    o.unseen !== false && unseen > 0 && { href: "/dashboard/bank", text: `${unseen} transfer or POS payment${unseen === 1 ? " is" : "s are"} not yet seen in the bank (${formatNaira(day.entries?.unconfirmedAmount ?? 0)})` },
  ];
  return rows.filter(Boolean) as AttentionRow[];
}
