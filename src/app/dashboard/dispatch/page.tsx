"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { AlertTriangle, Camera, ChevronDown, Download, Plus, Printer, Truck } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useBusiness } from "@/hooks/useBusiness";
import { dispatchApi, reportApi } from "@/lib/api";
import { formatNaira, formatStock } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import { DispatchStatusBadge } from "@/components/dispatch/status";
import { CloseDay } from "@/components/dispatch/CloseDay";
import { Expenses } from "@/components/dispatch/Expenses";
import { DayEntries } from "@/components/dispatch/DayEntries";
import { Alert, Button, Card, EmptyState, Field, Input, PageHeader, Skeleton, StatCard } from "@/components/ui";

const today = () => format(new Date(), "yyyy-MM-dd");

/** A section that stays shut until it is wanted. */
function Fold({ title, hint, open, children }: { title: string; hint?: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group overflow-hidden rounded-lg border border-border bg-surface shadow-card">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
        <span>
          <span className="font-display text-lg font-bold">{title}</span>
          {hint && <span className="ml-2 text-sm text-muted-foreground">{hint}</span>}
        </span>
        <ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      {children}
    </details>
  );
}

export default function DispatchDayPage() {
  const { user } = useAuth();
  const { isDistribution, isLoading: loadingBusiness } = useBusiness();
  const [date, setDate] = useState(today);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["dispatch-day", date],
    queryFn: () => dispatchApi.day(date),
    enabled: isDistribution,
  });

  if (loadingBusiness) return <Skeleton className="h-64 rounded-lg" />;
  if (!isDistribution) {
    return (
      <Alert tone="info" title="Dispatch is for distribution businesses">
        {user?.role === "OWNER" ? "Switch to Distribution under Settings to load vehicles and record returns." : "Ask the owner to switch the business to Distribution."}
      </Alert>
    );
  }

  const collected = (data?.totals.cashCollected ?? 0) + (data?.totals.transferCollected ?? 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Day sheet"
        description="What went out, what came back, and what was collected."
        actions={
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button variant="secondary" onClick={() => window.print()}><Printer /> Print</Button>
            <Button variant="secondary" onClick={() => reportApi.downloadCsv("day.csv", { date }, `day-${date}.csv`).catch(() => undefined)}><Download /> CSV</Button>
            <Button variant="secondary" asChild>
              <Link href="/dashboard/dispatch/ledger">
                <Camera /> From ledger photo
              </Link>
            </Button>
            <Button asChild>
              <Link href="/dashboard/dispatch/new">
                <Plus /> New take-out
              </Link>
            </Button>
          </div>
        }
      />

      <div className="max-w-xs">
        <Field label="Day">
          <Input type="date" value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </Field>
      </div>

      {error && (
        <Alert tone="danger" title="Could not load this day" onRetry={() => refetch()}>
          {getApiError(error)}
        </Alert>
      )}

      {isLoading || !data ? (
        !error && <Skeleton className="h-64 rounded-lg" />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard label="Sold (value)" value={formatNaira(data.totals.expected)} tone="info" />
            <StatCard label="Collected" value={formatNaira(collected)} note={`${formatNaira(data.totals.cashCollected)} cash · ${formatNaira(data.totals.transferCollected)} transfer`} tone="success" />
            <StatCard label="Still out" value={data.totals.openDispatches} note={data.totals.openDispatches ? "not settled yet" : "all settled"} tone={data.totals.openDispatches ? "warning" : "success"} />
          </div>

          {(() => {
            const shortfall = data.dispatches.filter((d) => d.status === "RECONCILED").reduce((n, d) => n + Number(d.totals.shortfall ?? 0), 0);
            const unseen = data.entries?.unconfirmedTransfers ?? 0;
            const rows = [
              data.totals.openDispatches > 0 && `${data.totals.openDispatches} take-out${data.totals.openDispatches === 1 ? " is" : "s are"} still out: enter what came back and settle up`,
              shortfall > 0 && `Short by ${formatNaira(shortfall)} across the settled take-outs`,
              unseen > 0 && `${unseen} transfer or POS payment${unseen === 1 ? " is" : "s are"} not yet seen in the bank (${formatNaira(data.entries?.unconfirmedAmount ?? 0)})`,
            ].filter(Boolean) as string[];
            if (rows.length === 0) return null;
            return (
              <Alert tone="warning" title="Needs attention">
                <ul className="space-y-1">{rows.map((r) => <li key={r} className="flex items-start gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{r}</li>)}</ul>
              </Alert>
            );
          })()}

          <CloseDay day={data} isOwner={user?.role === "OWNER"} />

          <Expenses day={data} isOwner={user?.role === "OWNER"} />

          {data.sizes.length > 0 && (
            <Fold title="By size" hint={`${data.sizes.length} size${data.sizes.length === 1 ? "" : "s"}`}>
              <table className="w-full border-t border-border text-left">
                <caption className="sr-only">By size</caption>
                <thead>
                  <tr className="text-sm text-muted-foreground">
                    <th scope="col" className="px-4 py-2 font-medium">Size</th>
                    <th scope="col" className="px-2 py-2 text-right font-medium">Loaded</th>
                    <th scope="col" className="px-2 py-2 text-right font-medium">Returned</th>
                    <th scope="col" className="px-2 py-2 text-right font-medium">Sold</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {data.sizes.map((s) => (
                    <tr key={s.productId} className="border-t border-border">
                      <th scope="row" className="px-4 py-2 font-semibold">{s.name}</th>
                      <td className="px-2 py-2 text-right tabular-nums">{formatStock(s.loadedPacks, s.packsPerCarton)}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{formatStock(s.returnedPacks, s.packsPerCarton)}</td>
                      <td className="px-2 py-2 text-right font-semibold tabular-nums">{formatStock(s.soldPacks, s.packsPerCarton)}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{formatNaira(s.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Fold>
          )}

          {(data.entries && (data.dispatches.some((d) => (d.entries?.length ?? 0) > 0) || data.entries.unattributedCash > 0 || data.entries.unattributedTransfer > 0)) && (
            <Fold title="By customer" hint="who paid what and how" open={(data.entries.unconfirmedTransfers ?? 0) > 0}>
              <DayEntries day={data} canTick={user?.role === "OWNER" || user?.role === "MANAGER"} bare />
            </Fold>
          )}

          {data.dispatches.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Truck />}
                title="Nothing taken out this day"
                hint="Start a take-out when a vehicle leaves the warehouse."
                action={
                  <Button asChild>
                    <Link href="/dashboard/dispatch/new">
                      <Plus /> New take-out
                    </Link>
                  </Button>
                }
              />
            </Card>
          ) : (
            <ul className="space-y-3" aria-label="Dispatches">
              {data.dispatches.map((d) => (
                <li key={d.id}>
                  <Link href={`/dashboard/dispatch/${d.id}`} className="block rounded-lg border border-border bg-surface p-4 shadow-card transition-colors hover:border-border-strong">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold">
                          {d.repName}
                          {d.vehicle && <span className="font-normal text-muted-foreground"> · {d.vehicle}</span>}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {d.number}
                          {d.area && ` · ${d.area}`} · from {d.fromLocation.name}
                        </p>
                      </div>
                      <DispatchStatusBadge status={d.status} />
                    </div>
                    <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm tabular-nums">
                      <span>Loaded <strong>{d.totals.loadedPacks}</strong> pks</span>
                      <span>Returned <strong>{d.totals.returnedPacks}</strong></span>
                      <span>Sold <strong>{d.totals.soldPacks}</strong></span>
                      <span className="font-semibold">{formatNaira(d.totals.expected)}</span>
                      {!!d.totals.credit && <span>On credit <strong>{formatNaira(d.totals.credit)}</strong></span>}
                      {d.totals.shortfall !== null && Number(d.totals.shortfall) !== 0 && (
                        <span className={Number(d.totals.shortfall) > 0 ? "font-semibold text-warning-soft-foreground" : "text-success-soft-foreground"}>
                          {Number(d.totals.shortfall) > 0 ? `Short ${formatNaira(d.totals.shortfall)}` : `Over ${formatNaira(-Number(d.totals.shortfall))}`}
                        </span>
                      )}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
