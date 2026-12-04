"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Factory, PackagePlus, Plus } from "lucide-react";
import { dispatchApi, productionApi, productsApi } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { formatNaira, formatStock, pluralize } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import { CloseDay } from "@/components/dispatch/CloseDay";
import { Expenses } from "@/components/dispatch/Expenses";
import { DispatchStatusBadge } from "@/components/dispatch/status";
import { Alert, buttonStyles, Field, Input, PageHeader, Skeleton } from "@/components/ui";
import { GetStarted } from "./GetStarted";
import { NeedsYou } from "./NeedsYou";
import { StepCard } from "./StepCard";

const today = () => format(new Date(), "yyyy-MM-dd");

/** The day of a distribution business, in the order it happens. */
export function TodayHome() {
  const { user } = useAuth();
  const manage = user?.role === "OWNER" || user?.role === "MANAGER";
  const [date, setDate] = useState(today);
  const isToday = date === today();
  const first = user?.name?.split(" ")[0];

  const day = useQuery({ queryKey: ["dispatch-day", date], queryFn: () => dispatchApi.day(date), enabled: manage });
  const stock = useQuery({ queryKey: ["stock-overview"], queryFn: async () => (await productsApi.getAll({ isActive: true, limit: 100 })).data.products });
  const batches = useQuery({ queryKey: ["production-batches"], queryFn: productionApi.batches, enabled: manage });

  if (!manage) {
    return (
      <div className="space-y-5">
        <PageHeader title={first ? `Hello, ${first}` : "Today"} description="Load-outs, returns and cash are recorded by a manager." />
        <Alert tone="info">Ask a manager to record load-outs. You can look at stock on the Stock page.</Alert>
        <Link href="/dashboard/products" className={buttonStyles()}>Open Stock</Link>
      </div>
    );
  }

  const d = day.data;
  const low = (stock.data ?? []).filter((p) => p.quantity <= p.reorderLevel);
  const out = d?.dispatches.filter((x) => x.status === "OUT") ?? [];
  const made = (batches.data ?? []).filter((b) => b.status === "COMPLETED" && b.date.slice(0, 10) === date);
  const collected = (d?.totals.cashCollected ?? 0) + (d?.totals.transferCollected ?? 0);
  const reconciled = (d?.dispatches ?? []).filter((x) => x.status === "RECONCILED");
  const shortfall = reconciled.reduce((n, x) => n + Number(x.totals.shortfall ?? 0), 0);
  const nothingLoaded = (d?.dispatches.length ?? 0) === 0;
  const closed = !!d?.closed;

  return (
    <div className="space-y-4">
      <PageHeader
        title={isToday ? (first ? `Today, ${first}` : "Today") : format(new Date(`${date}T00:00:00`), "EEE d MMM yyyy")}
        description={isToday ? "Your day, in the order it happens." : "Looking at a past day."}
      />

      <div className="max-w-xs">
        <Field label="Day">
          <Input type="date" value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </Field>
      </div>

      <NeedsYou manage={manage} />
      {isToday && <GetStarted />}

      {day.error && <Alert tone="danger" title="Could not load this day" onRetry={() => day.refetch()}>{getApiError(day.error)}</Alert>}

      <StepCard
        n={1}
        title="Stock ready"
        done={stock.data && stock.data.length > 0 && low.length === 0}
        status={stock.isLoading ? "Loading…" : low.length > 0 ? `${pluralize(low.length, "size")} running low` : `${pluralize(stock.data?.length ?? 0, "size")} in stock`}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/dashboard/production/new" className={buttonStyles({ variant: "soft", size: "sm" })}><Factory /> Record production</Link>
            <Link href="/dashboard/products" className={buttonStyles({ variant: "secondary", size: "sm" })}><PackagePlus /> Stock</Link>
          </div>
        }
      >
        {made.length > 0 && <p className="text-sm text-muted-foreground">Production recorded: {pluralize(made.length, "batch", "batches")} on this day.</p>}
        {stock.data && stock.data.length > 0 && (
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {stock.data.map((p) => (
              <li key={p.id} className={`rounded-md border p-2 ${p.quantity <= p.reorderLevel ? "border-warning bg-warning-soft" : "border-border"}`}>
                <p className="font-semibold">{p.name}</p>
                <p className="tabular-nums text-muted-foreground">{formatStock(p.quantity, p.packsPerCarton)}</p>
              </li>
            ))}
          </ul>
        )}
      </StepCard>

      <StepCard
        n={2}
        title="Out on the road"
        done={!!d && !nothingLoaded && out.length === 0}
        status={!d ? "Loading…" : nothingLoaded ? "Nothing loaded out yet" : out.length > 0 ? `${out.length} still out, ${pluralize(reconciled.length, "load-out")} reconciled` : "Everything is back and reconciled"}
        action={!closed && <Link href="/dashboard/dispatch/new" className={buttonStyles({ size: "sm" })}><Plus /> New load-out</Link>}
      >
        {(d?.dispatches.length ?? 0) > 0 && (
          <ul className="space-y-2">
            {d!.dispatches.map((x) => (
              <li key={x.id}>
                <Link href={`/dashboard/dispatch/${x.id}`} className="flex min-h-12 flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2 hover:border-border-strong">
                  <span>
                    <span className="font-semibold">{x.repName}</span>
                    <span className="text-muted-foreground"> · {x.totals.loadedPacks} packs{x.area ? ` · ${x.area}` : ""}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    {x.status === "OUT" ? <span className="text-sm font-semibold text-primary">Enter returns</span> : <span className="tabular-nums">{formatNaira(x.totals.expected)}</span>}
                    <DispatchStatusBadge status={x.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </StepCard>

      <StepCard
        n={3}
        title="Cash and credit"
        done={!!d && !nothingLoaded && out.length === 0 && shortfall <= 0}
        status={!d ? "Loading…" : `Sold ${formatNaira(d.totals.expected)} · collected ${formatNaira(collected)}${d.totals.creditGiven ? ` · on credit ${formatNaira(d.totals.creditGiven)}` : ""}`}
      >
        {shortfall > 0 && <Alert tone="warning">Short by {formatNaira(shortfall)} across reconciled load-outs. Open them to see which.</Alert>}
        {shortfall < 0 && <p className="text-success-soft-foreground">Over by {formatNaira(-shortfall)}.</p>}
      </StepCard>

      {d && (
        <>
          <Expenses day={d} isOwner={user?.role === "OWNER"} />
          <CloseDay day={d} isOwner={user?.role === "OWNER"} />
        </>
      )}
      {!d && !day.error && <Skeleton className="h-40 rounded-lg" />}
    </div>
  );
}
