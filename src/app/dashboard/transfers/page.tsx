"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Plus } from "lucide-react";
import { useBusiness } from "@/hooks/useBusiness";
import { transferApi } from "@/lib/api";
import { formatDateTime, formatStock } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import { TransferStatusBadge } from "@/components/transfers/status";
import type { TransferStatus } from "@/types";
import { Alert, Button, Card, EmptyState, PageHeader, SegmentedControl, Skeleton } from "@/components/ui";

const FILTERS: { value: "" | TransferStatus; label: string }[] = [
  { value: "", label: "All" }, { value: "IN_TRANSIT", label: "In transit" }, { value: "RECEIVED", label: "Received" },
];

export default function TransfersPage() {
  const { isDistribution, isLoading } = useBusiness();
  const [status, setStatus] = useState<"" | TransferStatus>("");
  const q = useQuery({
    queryKey: ["transfers", status],
    queryFn: () => transferApi.list({ status: status || undefined }),
    enabled: isDistribution,
  });

  if (isLoading) return <Skeleton className="h-48 rounded-lg" />;
  if (!isDistribution) return <Alert tone="info" title="Transfers are for distribution businesses">Switch to Distribution under Settings.</Alert>;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Transfers"
        description="Move stock between locations. Packs are counted as in transit until the other side confirms."
        actions={<Button asChild><Link href="/dashboard/transfers/new"><Plus /> New transfer</Link></Button>}
      />
      <SegmentedControl label="Filter by status" value={status} onChange={(v) => setStatus(v as "" | TransferStatus)} options={FILTERS} />
      {q.error && <Alert tone="danger" onRetry={() => q.refetch()}>{getApiError(q.error)}</Alert>}
      {q.isLoading ? (
        <Skeleton className="h-48 rounded-lg" />
      ) : q.data && q.data.transfers.length === 0 ? (
        <Card><EmptyState title="No transfers yet" hint="Send stock from one location to another and it shows here." /></Card>
      ) : (
        <Card>
          <ul className="divide-y divide-border">
            {q.data?.transfers.map((t) => (
              <li key={t.id}>
                <Link href={`/dashboard/transfers/${t.id}`} className="flex flex-col gap-1 px-4 py-3 hover:bg-muted/50 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold">
                      {t.number} <TransferStatusBadge status={t.status} />
                    </p>
                    <p className="flex items-center gap-1 text-muted-foreground">
                      {t.fromLocation.name} <ArrowRight className="size-4" aria-hidden /> {t.toLocation.name}
                    </p>
                  </div>
                  <div className="text-sm text-muted-foreground sm:text-right">
                    <p>{t.lines.map((l) => `${l.product.name} ${formatStock(l.packsSent, l.product.packsPerCarton)}`).join(", ")}</p>
                    <p>{formatDateTime(t.sentAt)}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
