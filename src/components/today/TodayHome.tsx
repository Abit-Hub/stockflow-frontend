"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Camera, ClipboardList, Factory, PackagePlus, Plus, Truck } from "lucide-react";
import { dispatchApi, productionApi, productsApi } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { formatNaira, formatStock, pluralize } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import { CloseDay } from "@/components/dispatch/CloseDay";
import { Expenses } from "@/components/dispatch/Expenses";
import { DispatchStatusBadge } from "@/components/dispatch/status";
import { dayAttention } from "@/lib/dayAttention";
import { Alert, buttonStyles, Field, Fold, Input, PageHeader, Skeleton, StatCard } from "@/components/ui";
import { CashierHome } from "./CashierHome";
import { GetStarted } from "./GetStarted";
import { NeedsYou } from "./NeedsYou";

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

  if (!manage) return <CashierHome />;

  const d = day.data;
  const low = (stock.data ?? []).filter((p) => p.quantity <= p.reorderLevel);
  const out = d?.dispatches.filter((x) => x.status === "OUT") ?? [];
  const made = (batches.data ?? []).filter((b) => b.status === "COMPLETED" && b.date.slice(0, 10) === date);
  const collected = (d?.totals.cashCollected ?? 0) + (d?.totals.transferCollected ?? 0);
  const reconciled = (d?.dispatches ?? []).filter((x) => x.status === "RECONCILED");
  const shortfall = reconciled.reduce((n, x) => n + Number(x.totals.shortfall ?? 0), 0);
  const closed = !!d?.closed;
  const unseen = d?.entries?.unconfirmedTransfers ?? 0;

  const actions = [
    { href: "/dashboard/dispatch/ledger", icon: Camera, label: "Ledger page", text: "Photograph a page" },
    ...(closed ? [] : [{ href: "/dashboard/dispatch/new", icon: Plus, label: "New take-out", text: "Something leaves the store" }]),
    { href: "/dashboard/stock-counts", icon: ClipboardList, label: "Stock count", text: "Count the store" },
    { href: "/dashboard/production/new", icon: Factory, label: "Production", text: "Record what was made" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={isToday ? (first ? `Today, ${first}` : "Today") : format(new Date(`${date}T00:00:00`), "EEE d MMM yyyy")}
        description={isToday ? "How the day is going." : "Looking at a past day."}
        actions={
          <div className="w-44">
            <Field label="Day" hideLabel>
              <Input type="date" aria-label="Day" value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} />
            </Field>
          </div>
        }
      />

      {day.error && <Alert tone="danger" title="Could not load this day" onRetry={() => day.refetch()}>{getApiError(day.error)}</Alert>}

      {/* The four numbers that tell you how the day stands */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Sold" value={d ? formatNaira(d.totals.expected) : "…"} tone="info" />
        <StatCard label="Collected" value={d ? formatNaira(collected) : "…"} note={d ? `${formatNaira(d.totals.cashCollected)} cash · ${formatNaira(d.totals.transferCollected)} transfer or POS` : undefined} tone="success" />
        <StatCard label="Still out" value={d ? d.totals.openDispatches : "…"} note={d ? (d.totals.openDispatches ? "not settled yet" : d.dispatches.length ? "all settled" : "nothing taken out") : undefined} tone={d?.totals.openDispatches ? "warning" : "success"} />
        <StatCard label="Not yet in the bank" value={d ? unseen : "…"} note={d && unseen > 0 ? formatNaira(d.entries?.unconfirmedAmount ?? 0) : "all seen"} tone={unseen > 0 ? "warning" : "success"} />
      </div>

      <NeedsYou manage={manage} extra={d ? dayAttention(d, { unseen: false }) : []} />
      {isToday && <GetStarted />}

      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Do something">
        {actions.map((a) => (
          <li key={a.href}>
            <Link href={a.href} className="flex min-h-24 flex-col justify-between rounded-lg border border-border bg-surface p-4 shadow-card transition-colors hover:border-border-strong">
              <a.icon className="size-6 text-primary" aria-hidden />
              <span>
                <span className="block font-semibold">{a.label}</span>
                <span className="block text-sm text-muted-foreground">{a.text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <Fold title="Take-outs" hint={d ? (d.dispatches.length === 0 ? "none yet" : `${d.dispatches.length}, ${out.length} still out`) : "…"} open={out.length > 0}>
        <div className="space-y-2 border-t border-border p-4">
          {d && d.dispatches.length === 0 && <p className="text-muted-foreground">Nothing has been taken out {isToday ? "yet" : "this day"}.</p>}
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
                      {x.status === "OUT" ? <span className="text-sm font-semibold text-primary">Enter what came back</span> : <span className="tabular-nums">{formatNaira(x.totals.expected)}</span>}
                      <DispatchStatusBadge status={x.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link href="/dashboard/dispatch" className={buttonStyles({ variant: "secondary", size: "sm" })}><Truck /> Open the day sheet</Link>
        </div>
      </Fold>

      <Fold title="Stock" hint={stock.isLoading ? "…" : low.length > 0 ? `${pluralize(low.length, "size")} running low` : `${pluralize(stock.data?.length ?? 0, "size")}, none low`} open={low.length > 0}>
        <div className="space-y-3 border-t border-border p-4">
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
          <Link href="/dashboard/products" className={buttonStyles({ variant: "secondary", size: "sm" })}><PackagePlus /> Open stock</Link>
        </div>
      </Fold>

      <Fold title="Cash and credit" hint={d ? `on credit ${formatNaira(d.totals.creditGiven ?? 0)}` : "…"}>
        <div className="space-y-2 border-t border-border p-4">
          <p>Sold {d ? formatNaira(d.totals.expected) : "…"} · collected {formatNaira(collected)}</p>
          {shortfall > 0 && <Alert tone="warning">Short by {formatNaira(shortfall)} across settled take-outs. Open them to see which.</Alert>}
          {shortfall < 0 && <p className="text-success-soft-foreground">Over by {formatNaira(-shortfall)}.</p>}
        </div>
      </Fold>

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
