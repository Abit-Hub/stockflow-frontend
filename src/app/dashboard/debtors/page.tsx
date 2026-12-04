"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { differenceInCalendarDays } from "date-fns";
import { Wallet } from "lucide-react";
import { customerApi } from "@/lib/api";
import { formatDate, formatNaira } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import { PaymentDialog } from "@/components/customers/PaymentDialog";
import { RemindButton } from "@/components/customers/RemindButton";
import type { Debtor } from "@/types";
import { Alert, Badge, Button, Card, EmptyState, PageHeader, Skeleton, StatCard } from "@/components/ui";

const TONE = { "0-30": "neutral", "31-60": "warning", "60+": "danger" } as const;
const BUCKET_LABEL = { "0-30": "Up to 30 days", "31-60": "31 to 60 days", "60+": "Over 60 days" } as const;

const owingText = (days: number) => (days === 0 ? "since today" : days === 1 ? "owing 1 day" : `owing ${days} days`);

const remindedText = (iso: string | null) => {
  if (!iso) return "Not reminded yet";
  const days = differenceInCalendarDays(new Date(), new Date(iso));
  return days <= 0 ? "Reminded today" : days === 1 ? "Reminded yesterday" : `Reminded ${days} days ago`;
};

export default function DebtorsPage() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["debtors"], queryFn: customerApi.debtors });
  const [paying, setPaying] = useState<Debtor | null>(null);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Debtors"
        description="Who owes you, how much, and for how long. Tap Remind on WhatsApp to open the chat with the message ready. You press send."
        actions={<Link href="/dashboard/customers" className="text-primary underline-offset-4 hover:underline">All customers</Link>}
      />

      {error && <Alert tone="danger" title="Could not load debtors" onRetry={() => refetch()}>{getApiError(error)}</Alert>}
      {isLoading && <Skeleton className="h-60 rounded-lg" />}

      {data && (
        <>
          <section aria-label="Totals" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard className="col-span-2 sm:col-span-1" label="Total owed" value={formatNaira(data.total)} note={`${data.debtors.length} ${data.debtors.length === 1 ? "customer" : "customers"}`} tone="warning" />
            {(["0-30", "31-60", "60+"] as const).map((b) => (
              <StatCard key={b} label={BUCKET_LABEL[b]} value={formatNaira(data.aging[b])} tone={b === "60+" && data.aging[b] > 0 ? "danger" : "neutral"} />
            ))}
          </section>

          {data.debtors.length === 0 ? (
            <EmptyState icon={<Wallet />} title="Nobody owes you anything" hint="When a sale or a dispatch is given on credit, the customer shows up here." />
          ) : (
            <ul className="space-y-3" aria-label="Customers who owe">
              {data.debtors.map((d) => (
                <li key={d.customerId}>
                  <Card className="space-y-3 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link href={`/dashboard/customers/${d.customerId}`} className="font-display text-lg font-bold underline-offset-4 hover:underline">
                          {d.name}
                        </Link>
                        <p className="text-sm text-muted-foreground">
                          {[d.area, d.phone ? `+${d.phone}` : "No phone number"].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-2xl font-extrabold tabular-nums">{formatNaira(d.balance)}</p>
                        <Badge tone={TONE[d.bucket]}>{owingText(d.daysOwing)}</Badge>
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Oldest unpaid from {formatDate(d.since)} · {remindedText(d.lastRemindedAt)}
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
                      <RemindButton customerId={d.customerId} url={d.whatsappUrl} size="md" />
                      <Button onClick={() => setPaying(d)}>Record payment</Button>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {paying && <PaymentDialog customerId={paying.customerId} name={paying.name} balance={paying.balance} onClose={() => setPaying(null)} />}
    </div>
  );
}
