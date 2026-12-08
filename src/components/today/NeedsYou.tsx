"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ClipboardCheck, Landmark, Wallet } from "lucide-react";
import { customerApi, reviewApi } from "@/lib/api";
import { bankApi } from "@/lib/api/bank.api";
import { useOutbox } from "@/lib/offline/hooks";
import { formatNaira } from "@/lib/format";
import type { AttentionRow } from "@/lib/dayAttention";

/** Things waiting for a person, each a link. Shows nothing when there is nothing. */
export function NeedsYou({ manage, extra = [] }: { manage: boolean; extra?: AttentionRow[] }) {
  const { attention } = useOutbox();
  const approvals = useQuery({ queryKey: ["pending-count"], queryFn: reviewApi.pendingCount, enabled: manage, refetchInterval: 60_000 });
  const debtors = useQuery({ queryKey: ["debtors"], queryFn: customerApi.debtors, enabled: manage });
  const bank = useQuery({ queryKey: ["bank-unconfirmed"], queryFn: bankApi.unconfirmed, enabled: manage, refetchInterval: 60_000 });
  const unseen = bank.data ?? [];
  const unseenTotal = unseen.reduce((n, t) => n + t.amount, 0);
  const overdue = debtors.data?.debtors.filter((d) => d.bucket === "60+") ?? [];
  const overdueTotal = overdue.reduce((n, d) => n + d.balance, 0);

  const rows = [
    attention.length > 0 && { href: "/dashboard/sync", icon: AlertTriangle, text: `${attention.length} saved on this phone ${attention.length === 1 ? "was" : "were"} refused by the server`, tone: "text-danger-soft-foreground" },
    (approvals.data ?? 0) > 0 && { href: "/dashboard/approvals", icon: ClipboardCheck, text: `${approvals.data} ${approvals.data === 1 ? "change is" : "changes are"} waiting for approval`, tone: "text-warning-soft-foreground" },
    unseen.length > 0 && { href: "/dashboard/bank", icon: Landmark, text: `${unseen.length} ${unseen.length === 1 ? "payment is" : "payments are"} not yet seen in the bank (${formatNaira(unseenTotal)})`, tone: "text-warning-soft-foreground" },
    overdue.length > 0 && { href: "/dashboard/debtors", icon: Wallet, text: `${overdue.length} ${overdue.length === 1 ? "customer has" : "customers have"} owed for over 60 days (${formatNaira(overdueTotal)})`, tone: "text-warning-soft-foreground" },
  ].filter(Boolean) as { href?: string; icon: typeof Wallet; text: string; tone: string }[];
  // What the day itself needs (take-outs still out, money short) comes first
  rows.unshift(...extra.map((e) => ({ href: e.href, icon: AlertTriangle, text: e.text, tone: "text-warning-soft-foreground" })));

  if (rows.length === 0) return null;
  return (
    <ul className="space-y-2" aria-label="Needs you">
      {rows.map((r) => (
        <li key={r.text}>
          {r.href ? (
            <Link href={r.href} className="flex min-h-12 items-center gap-3 rounded-lg border border-border bg-surface px-4 py-2 shadow-card hover:border-border-strong">
              <r.icon className={`size-5 shrink-0 ${r.tone}`} aria-hidden />
              <span className="font-semibold">{r.text}</span>
            </Link>
          ) : (
            <div className="flex min-h-12 items-center gap-3 rounded-lg border border-border bg-surface px-4 py-2 shadow-card">
              <r.icon className={`size-5 shrink-0 ${r.tone}`} aria-hidden />
              <span className="font-semibold">{r.text}</span>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
