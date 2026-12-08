"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Camera, Landmark, Package } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { bankApi } from "@/lib/api/bank.api";
import { formatNaira } from "@/lib/format";
import { PageHeader } from "@/components/ui";

/** What a cashier does in a day, as three big buttons. */
export function CashierHome() {
  const { user } = useAuth();
  const first = user?.name?.split(" ")[0];
  const open = useQuery({ queryKey: ["bank-unconfirmed"], queryFn: bankApi.unconfirmed, refetchInterval: 60_000 });
  const waiting = open.data?.length ?? 0;
  const total = (open.data ?? []).reduce((n, t) => n + t.amount, 0);

  const tiles = [
    { href: "/dashboard/dispatch/ledger", icon: Camera, title: "Ledger page", text: "Photograph a page and save the day" },
    { href: "/dashboard/bank", icon: Landmark, title: "Payments to tick", text: open.isLoading ? "Checking…" : waiting > 0 ? `${waiting} not yet seen in the bank · ${formatNaira(total)}` : "Everything has been seen in the bank", badge: waiting },
    { href: "/dashboard/products", icon: Package, title: "Stock", text: "What is in the store" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title={first ? `Hello, ${first}` : "Today"} description="What do you want to do?" />
      <ul className="grid gap-3 sm:grid-cols-3">
        {tiles.map((t) => (
          <li key={t.href}>
            <Link href={t.href} className="relative flex min-h-36 flex-col justify-between rounded-lg border border-border bg-surface p-5 shadow-card transition-colors hover:border-border-strong">
              <t.icon className="size-8 text-primary" aria-hidden />
              <span>
                <span className="block font-display text-xl font-bold">{t.title}</span>
                <span className="block text-sm text-muted-foreground">{t.text}</span>
              </span>
              {!!t.badge && <span className="absolute right-4 top-4 rounded-full bg-warning px-2.5 py-0.5 text-sm font-bold text-warning-foreground" aria-label={`${t.badge} waiting`}>{t.badge}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
