"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ShoppingCart, TrendingDown, TrendingUp } from "lucide-react";
import { dashboardApi } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { useBusiness } from "@/hooks/useBusiness";
import { TodayHome } from "@/components/today/TodayHome";
import { formatNaira, label, pluralize, PAYMENT_LABELS } from "@/lib/format";
import { getApiError, cn } from "@/lib/utils";
import { Alert, Badge, buttonStyles, Card, EmptyState, PageHeader, Skeleton } from "@/components/ui";
import { Package } from "lucide-react";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function DashboardPage() {
  const { isDistribution, isLoading: loadingBusiness } = useBusiness();
  if (loadingBusiness) return <Skeleton className="h-64 rounded-lg" />;
  return isDistribution ? <TodayHome /> : <ShopDashboard />;
}

function ShopDashboard() {
  const { user } = useAuth();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["dashboard-stats"],
    queryFn: async () => (await dashboardApi.getStats()).data,
    refetchInterval: 60_000,
  });

  const firstName = user?.name?.split(" ")[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title={firstName ? `Hello, ${firstName}` : "Dashboard"}
        description="How the shop is doing today."
        actions={
          <Link href="/dashboard/pos" className={buttonStyles({ size: "lg" })}>
            <ShoppingCart /> Open point of sale
          </Link>
        }
      />

      {error ? (
        <Alert tone="danger" title="Could not load the dashboard" onRetry={() => refetch()}>
          {getApiError(error)}
        </Alert>
      ) : isLoading || !data ? (
        <div className="space-y-4">
          <Skeleton className="h-44 rounded-lg" />
          <Skeleton className="h-64 rounded-lg" />
        </div>
      ) : (
        <Content data={data} />
      )}
    </div>
  );
}

type Stats = NonNullable<Awaited<ReturnType<typeof dashboardApi.getStats>>["data"]>;

function Content({ data }: { data: Stats }) {
  const { today, yesterday, last7Days, paymentSplit, inventory } = data;
  const noSalesYet = last7Days.every((d) => d.transactions === 0);
  const diff = today.sales - yesterday.sales;
  const comparison =
    yesterday.sales === 0
      ? today.sales > 0
        ? "Nothing sold yesterday"
        : null
      : `${formatNaira(Math.abs(diff))} ${diff >= 0 ? "more" : "less"} than yesterday`;

  return (
    <>
      {/* Takings: the one big number */}
      <Card className="receipt-edge overflow-hidden p-5 sm:p-7">
        <p className="font-medium text-muted-foreground">Today&apos;s takings</p>
        <p className="mt-1 font-display text-5xl font-extrabold tabular-nums tracking-tight sm:text-6xl">
          {formatNaira(today.sales)}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-muted-foreground">
          <span>{pluralize(today.transactions, "sale")}</span>
          {comparison && (
            <Badge tone={diff >= 0 ? "success" : "warning"} icon={diff >= 0 ? <TrendingUp /> : <TrendingDown />}>
              {comparison}
            </Badge>
          )}
          <span>
            Profit <strong className="font-bold tabular-nums text-success-soft-foreground">{formatNaira(today.profit)}</strong>
          </span>
        </div>

        {today.sales > 0 && (
          <div className="mt-5">
            <div
              className="flex h-3 overflow-hidden rounded-full bg-surface-2"
              role="img"
              aria-label={`Paid by: ${(["CASH", "TRANSFER", "POS"] as const)
                .map((m) => `${label(PAYMENT_LABELS, m)} ${formatNaira(paymentSplit[m])}`)
                .join(", ")}`}
            >
              {(["CASH", "TRANSFER", "POS"] as const).map((m, i) => (
                <span
                  key={m}
                  style={{ width: `${(paymentSplit[m] / today.sales) * 100}%` }}
                  className={["bg-primary", "bg-success", "bg-warning"][i]}
                />
              ))}
            </div>
            <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              {(["CASH", "TRANSFER", "POS"] as const).map((m, i) => (
                <li key={m} className="flex items-center gap-2">
                  <span aria-hidden className={cn("size-2.5 rounded-full", ["bg-primary", "bg-success", "bg-warning"][i])} />
                  {label(PAYMENT_LABELS, m)} <span className="font-semibold tabular-nums">{formatNaira(paymentSplit[m])}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-display text-lg font-bold">Last 7 days</h2>
          {noSalesYet ? (
            <EmptyState
              icon={<ShoppingCart />}
              title="No sales this week yet"
              hint="Your first sale will show up here."
              className="py-8"
            />
          ) : (
            <WeekChart days={last7Days} />
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-lg font-bold">Running low</h2>
            {inventory.outOfStockCount > 0 && (
              <Badge tone="danger">{inventory.outOfStockCount} out of stock</Badge>
            )}
          </div>
          {inventory.lowStockProducts.length === 0 ? (
            <EmptyState
              icon={<Package />}
              title="Stock looks healthy"
              hint="Nothing is at or below its reorder level."
              className="py-8"
            />
          ) : (
            <>
              <ul className="mt-2 divide-y divide-border">
                {inventory.lowStockProducts.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{p.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {p.quantity <= 0 ? "Out of stock" : `${p.quantity} left`}, reorder at {p.reorderLevel}
                      </p>
                    </div>
                    <Link
                      href={`/dashboard/products?restock=${p.id}`}
                      className={buttonStyles({ variant: "soft", size: "sm" })}
                    >
                      Restock
                    </Link>
                  </li>
                ))}
              </ul>
              {inventory.lowStockCount > inventory.lowStockProducts.length && (
                <Link href="/dashboard/products?stock=low" className="mt-2 inline-flex items-center gap-1 font-semibold text-primary">
                  See all {inventory.lowStockCount} <ArrowRight className="size-4" />
                </Link>
              )}
            </>
          )}
        </Card>
      </div>

      {data.recentSales.length > 0 && (
        <Card className="p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-lg font-bold">Latest sales</h2>
            <Link href="/dashboard/sales" className="font-semibold text-primary">
              All sales
            </Link>
          </div>
          <ul className="mt-2 divide-y divide-border">
            {data.recentSales.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-semibold tabular-nums">{formatNaira(s.total)}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {label(PAYMENT_LABELS, s.paymentMethod)} · {s.invoiceNumber} · {s.cashier.name}
                  </p>
                </div>
                <time className="shrink-0 text-sm text-muted-foreground" dateTime={s.createdAt}>
                  {new Date(s.createdAt).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" })}
                </time>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

/** Seven bars, today last. Bars are labelled with the amount, so no axis or hover is needed. */
function WeekChart({ days }: { days: Stats["last7Days"] }) {
  const max = Math.max(...days.map((d) => d.sales), 1);
  const best = days.reduce((a, b) => (b.sales > a.sales ? b : a));
  return (
    <div className="mt-4">
      <div className="flex h-44 items-end gap-2" role="img" aria-label={`Sales for the last 7 days: ${days.map((d) => `${DAY_NAMES[new Date(d.date + "T12:00:00").getDay()]} ${formatNaira(d.sales)}`).join(", ")}`}>
        {days.map((d, i) => {
          const today = i === days.length - 1;
          return (
            <div key={d.date} className="flex h-full min-w-0 flex-1 flex-col justify-end text-center">
              <span className={cn("mb-1 truncate text-xs tabular-nums", d === best ? "font-bold text-foreground" : "text-muted-foreground")}>
                {d.sales > 0 ? compact(d.sales) : ""}
              </span>
              <div
                style={{ height: `${Math.max((d.sales / max) * 100, d.sales > 0 ? 4 : 1)}%` }}
                className={cn("rounded-t-md", today ? "bg-primary" : "bg-primary/35")}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-2">
        {days.map((d, i) => (
          <span key={d.date} className={cn("min-w-0 flex-1 text-center text-xs", i === days.length - 1 ? "font-bold" : "text-muted-foreground")}>
            {i === days.length - 1 ? "Today" : DAY_NAMES[new Date(d.date + "T12:00:00").getDay()]}
          </span>
        ))}
      </div>
    </div>
  );
}

const compact = (n: number) =>
  n >= 1_000_000 ? `${+(n / 1_000_000).toFixed(1)}m` : n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : String(Math.round(n));

