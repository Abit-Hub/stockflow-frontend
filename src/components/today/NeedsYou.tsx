"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ClipboardCheck, Wallet } from "lucide-react";
import { customerApi, reviewApi } from "@/lib/api";
import { useOutbox } from "@/lib/offline/hooks";
import { formatNaira } from "@/lib/format";

/** Things waiting for a person, each a link. Shows nothing when there is nothing. */
export function NeedsYou({ manage }: { manage: boolean }) {
  const { attention } = useOutbox();
  const approvals = useQuery({ queryKey: ["pending-count"], queryFn: reviewApi.pendingCount, enabled: manage, refetchInterval: 60_000 });
  const debtors = useQuery({ queryKey: ["debtors"], queryFn: customerApi.debtors, enabled: manage });
  const overdue = debtors.data?.debtors.filter((d) => d.bucket === "60+") ?? [];
  const overdueTotal = overdue.reduce((n, d) => n + d.balance, 0);

  const rows = [
    attention.length > 0 && { href: "/dashboard/sync", icon: AlertTriangle, text: `${attention.length} saved on this phone ${attention.length === 1 ? "was" : "were"} refused by the server`, tone: "text-danger-soft-foreground" },
    (approvals.data ?? 0) > 0 && { href: "/dashboard/approvals", icon: ClipboardCheck, text: `${approvals.data} ${approvals.data === 1 ? "change is" : "changes are"} waiting for approval`, tone: "text-warning-soft-foreground" },
    overdue.length > 0 && { href: "/dashboard/debtors", icon: Wallet, text: `${overdue.length} ${overdue.length === 1 ? "customer has" : "customers have"} owed for over 60 days (${formatNaira(overdueTotal)})`, tone: "text-warning-soft-foreground" },
  ].filter(Boolean) as { href: string; icon: typeof Wallet; text: string; tone: string }[];

  if (rows.length === 0) return null;
  return (
    <ul className="space-y-2" aria-label="Needs you">
      {rows.map((r) => (
        <li key={r.href}>
          <Link href={r.href} className="flex min-h-12 items-center gap-3 rounded-lg border border-border bg-surface px-4 py-2 shadow-card hover:border-border-strong">
            <r.icon className={`size-5 shrink-0 ${r.tone}`} aria-hidden />
            <span className="font-semibold">{r.text}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
