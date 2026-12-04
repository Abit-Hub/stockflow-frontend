"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ChevronLeft, ChevronRight, Download, TrendingDown, TrendingUp } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useBusiness } from "@/hooks/useBusiness";
import { locationsApi, reportApi } from "@/lib/api";
import { categoryLabel } from "@/lib/api/expense.api";
import { formatNaira, formatStock } from "@/lib/format";
import { compareRange, groupForMode, labelFor, pctChange, rangeFor, step, type CompareMode, type PeriodMode, type Range } from "@/lib/period";
import { getApiError } from "@/lib/utils";
import { BarSeries } from "@/components/reports/BarSeries";
import type { Report, ReportSize } from "@/types";
import { Alert, Badge, Button, Card, Field, IconButton, Input, PageHeader, SegmentedControl, Select, Skeleton, StatCard, useToast } from "@/components/ui";

const today = () => format(new Date(), "yyyy-MM-dd");
const MODES: { value: PeriodMode; label: string }[] = [
  { value: "day", label: "Day" }, { value: "week", label: "Week" }, { value: "month", label: "Month" }, { value: "year", label: "Year" }, { value: "custom", label: "Custom" },
];

/** A size is slow when more than half of what went out came back, or sales fell a lot against the earlier period. */
const SLOW_SELL_THROUGH = 0.5;
const SLOW_DROP = -30;

function Change({ now, before, money = true }: { now: number; before: number; money?: boolean }) {
  const pct = pctChange(now, before);
  const diff = now - before;
  if (diff === 0) return <span className="text-muted-foreground">no change</span>;
  const up = diff > 0;
  return (
    <span className={`inline-flex items-center gap-1 tabular-nums ${up ? "text-success-soft-foreground" : "text-warning-soft-foreground"}`}>
      {up ? <TrendingUp className="size-4" aria-hidden /> : <TrendingDown className="size-4" aria-hidden />}
      {money ? formatNaira(Math.abs(diff)) : Math.abs(diff).toLocaleString()} {up ? "up" : "down"}
      {pct !== null ? ` (${up ? "+" : "−"}${Math.abs(Math.round(pct))}%)` : ""}
    </span>
  );
}

export default function ReportsPage() {
  const { user } = useAuth();
  const { isDistribution, isLoading: loadingBusiness } = useBusiness();
  const toast = useToast();
  const [mode, setMode] = useState<PeriodMode>("week");
  const [anchor, setAnchor] = useState(today);
  const [custom, setCustom] = useState<Range>({ from: today(), to: today() });
  const [how, setHow] = useState<CompareMode>("none");
  const [locationId, setLocationId] = useState("");
  const locations = useQuery({ queryKey: ["locations"], queryFn: locationsApi.getAll, enabled: isDistribution && user?.role === "OWNER" });
  const [customCompare, setCustomCompare] = useState<Range>({ from: today(), to: today() });

  const range = rangeFor(mode, anchor, custom);
  const groupBy = groupForMode(mode, range);
  const other = compareRange(mode, range, how, customCompare);

  const current = useQuery({ queryKey: ["report", range, groupBy, locationId], queryFn: () => reportApi.summary(range.from, range.to, groupBy, locationId), enabled: isDistribution && range.from <= range.to });
  const before = useQuery({ queryKey: ["report", other, groupBy, locationId], queryFn: () => reportApi.summary(other!.from, other!.to, groupBy, locationId), enabled: isDistribution && !!other && other.from <= other.to });

  if (loadingBusiness) return <Skeleton className="h-64 rounded-lg" />;
  if (!isDistribution) {
    return <Alert tone="info" title="Reports are for distribution businesses">{user?.role === "OWNER" ? "Switch to Distribution under Settings." : "Ask the owner to switch the business to Distribution."}</Alert>;
  }

  const data = current.data;
  const prev = before.data;

  const download = async () => {
    try {
      await reportApi.downloadCsv("summary.csv", { from: range.from, to: range.to, groupBy, ...(locationId ? { locationId } : {}) }, `report-${range.from}-to-${range.to}.csv`);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports"
        description="Sales, expenses and profit for any period."
        actions={<Button variant="secondary" onClick={download} disabled={!data}><Download /> Export CSV</Button>}
      />

      <div className="space-y-3">
        <SegmentedControl label="Period" options={MODES} value={mode} onChange={setMode} />
        {mode === "custom" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="From"><Input type="date" value={custom.from} onChange={(e) => e.target.value && setCustom({ ...custom, from: e.target.value })} /></Field>
            <Field label="To" error={custom.from > custom.to ? "Must be on or after the start" : undefined}><Input type="date" value={custom.to} onChange={(e) => e.target.value && setCustom({ ...custom, to: e.target.value })} /></Field>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <IconButton aria-label="Previous period" variant="secondary" onClick={() => setAnchor(step(mode, anchor, -1))}><ChevronLeft /></IconButton>
            <p className="text-center font-display text-lg font-bold">{labelFor(mode, range)}</p>
            <IconButton aria-label="Next period" variant="secondary" onClick={() => setAnchor(step(mode, anchor, 1))}><ChevronRight /></IconButton>
          </div>
        )}
        {(locations.data?.filter((l) => l.isActive).length ?? 0) > 1 && (
          <Field label="Location">
            <Select value={locationId} onChange={(e) => setLocationId(e.target.value)}>
              <option value="">All locations</option>
              {locations.data?.filter((l) => l.isActive).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </Select>
          </Field>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Compare with">
            <Select value={how} onChange={(e) => setHow(e.target.value as CompareMode)}>
              <option value="none">Nothing</option>
              <option value="previous">The period before</option>
              <option value="lastYear">Same period last year</option>
              <option value="custom">A date range I choose</option>
            </Select>
          </Field>
          {how === "custom" && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="From"><Input type="date" value={customCompare.from} onChange={(e) => e.target.value && setCustomCompare({ ...customCompare, from: e.target.value })} /></Field>
              <Field label="To"><Input type="date" value={customCompare.to} onChange={(e) => e.target.value && setCustomCompare({ ...customCompare, to: e.target.value })} /></Field>
            </div>
          )}
        </div>
        {other && <p className="text-sm text-muted-foreground">Comparing {labelFor("custom", range)} with {labelFor("custom", other)}.</p>}
      </div>

      {data?.scope?.locationId && (
        <Alert tone="info" title="One location">Sales and stock here are for this location only. Expenses, credit and profit are for the whole business, so profit is not shown.</Alert>
      )}

      {current.error && <Alert tone="danger" title="Could not load this report" onRetry={() => current.refetch()}>{getApiError(current.error)}</Alert>}
      {current.isLoading && <Skeleton className="h-96 rounded-lg" />}

      {data && (
        <>
          {!data.totals.costComplete && (
            <Alert tone="warning" title="Profit is incomplete">
              Add a cost price for {data.totals.missingCostSizes.map((s) => s.name).join(", ")} in Products to see profit. Sales, expenses and net are correct.
            </Alert>
          )}
          {data.days.withActivity > data.days.closed && (
            <Alert tone="info">{data.days.withActivity - data.days.closed} of {data.days.withActivity} days in this period are not closed yet.</Alert>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Sales" value={formatNaira(data.totals.sales)} note={prev && <Change now={data.totals.sales} before={prev.totals.sales} />} tone="info" />
            <StatCard label="Expenses" value={formatNaira(data.totals.expenses)} note={prev && <Change now={data.totals.expenses} before={prev.totals.expenses} />} tone="warning" />
            <StatCard label="Net (sales − expenses)" value={data.scope?.locationId ? "Whole business" : formatNaira(data.totals.net)} note={data.scope?.locationId ? "Expenses are not split by location" : prev && <Change now={data.totals.net} before={prev.totals.net} />} tone="success" />
            <StatCard
              label="Profit"
              value={data.scope?.locationId ? "Whole business" : data.totals.profit === null ? "Incomplete" : formatNaira(data.totals.profit)}
              note={data.scope?.locationId ? "Expenses are not split by location" : data.totals.profit === null ? "Needs cost prices" : prev?.totals.profit != null ? <Change now={data.totals.profit} before={prev.totals.profit} /> : "After cost of goods and expenses"}
              tone="info"
            />
          </div>

          <Card className="p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-lg font-bold">Sales over time</h2>
              {prev && <span className="flex items-center gap-3 text-sm text-muted-foreground"><span className="inline-block size-3 rounded-sm bg-primary" /> This period <span className="inline-block size-3 rounded-sm bg-muted-foreground/30" /> Compared</span>}
            </div>
            <div className="mt-4"><BarSeries series={data.series} groupBy={groupBy} compare={prev?.series} /></div>
          </Card>

          <Sizes data={data} prev={prev} />

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="font-display text-lg font-bold">Expenses by category</h2>
              {data.expensesByCategory.length === 0 ? <p className="mt-2 text-muted-foreground">No expenses in this period.</p> : (
                <ul className="mt-2 divide-y divide-border">
                  {data.expensesByCategory.map((c) => (
                    <li key={c.category} className="flex justify-between gap-3 py-2 tabular-nums"><span>{categoryLabel(c.category)}</span><strong>{formatNaira(c.amount)}</strong></li>
                  ))}
                </ul>
              )}
            </Card>
            <Card className="p-5">
              <h2 className="font-display text-lg font-bold">Money collected</h2>
              <dl className="mt-2 space-y-2 tabular-nums">
                <div className="flex justify-between"><dt>Cash</dt><dd className="font-semibold">{formatNaira(data.cash.cash)}</dd></div>
                <div className="flex justify-between"><dt>Transfers</dt><dd className="font-semibold">{formatNaira(data.cash.transfer)}</dd></div>
                {!!data.cash.onCredit && <div className="flex justify-between"><dt>Given on credit</dt><dd className="font-semibold">{formatNaira(data.cash.onCredit)}</dd></div>}
                <div className="flex justify-between border-t border-border pt-2"><dt>Short (reconciled dispatches)</dt><dd className={`font-semibold ${data.cash.shortfall > 0 ? "text-warning-soft-foreground" : ""}`}>{data.cash.shortfall > 0 ? formatNaira(data.cash.shortfall) : data.cash.shortfall < 0 ? `Over ${formatNaira(-data.cash.shortfall)}` : "None"}</dd></div>
              </dl>
            </Card>
            {data.credit && (data.credit.given > 0 || data.credit.collected > 0 || data.credit.outstanding > 0) && (
              <Card className="p-5">
                <h2 className="font-display text-lg font-bold">Credit</h2>
                <dl className="mt-2 space-y-2 tabular-nums">
                  <div className="flex justify-between"><dt>Given on credit in this period</dt><dd className="font-semibold">{formatNaira(data.credit.given)}</dd></div>
                  <div className="flex justify-between"><dt>Collected from debtors</dt><dd className="font-semibold">{formatNaira(data.credit.collected)}</dd></div>
                  <div className="flex justify-between border-t border-border pt-2"><dt>Owed to you now</dt><dd className="font-semibold">{formatNaira(data.credit.outstanding)}</dd></div>
                </dl>
                <Link href="/dashboard/debtors" className="mt-2 inline-block text-primary underline-offset-4 hover:underline">See who owes</Link>
              </Card>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Sizes({ data, prev }: { data: Report; prev?: Report }) {
  const before = new Map((prev?.sizes ?? []).map((s) => [s.productId, s]));
  const fast = new Set(data.sizes.filter((s) => s.sales > 0).slice(0, 2).map((s) => s.productId));
  const slow = (s: ReportSize) => {
    const b = before.get(s.productId);
    const drop = b && b.sales > 0 ? pctChange(s.sales, b.sales) : null;
    return (s.sellThrough !== null && s.sellThrough < SLOW_SELL_THROUGH) || (drop !== null && drop < SLOW_DROP);
  };

  return (
    <Card className="p-5">
      <h2 className="font-display text-lg font-bold">By size</h2>
      {data.sizes.length === 0 ? <p className="mt-2 text-muted-foreground">Nothing sold in this period.</p> : (
        <ul className="mt-2 divide-y divide-border">
          {data.sizes.map((s) => {
            const b = before.get(s.productId);
            return (
              <li key={s.productId} className="space-y-1 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-2 font-semibold">{s.name}{fast.has(s.productId) && <Badge tone="success">Fast mover</Badge>}{slow(s) && <Badge tone="warning">Slow</Badge>}</p>
                  <p className="font-display text-lg font-bold tabular-nums">{formatNaira(s.sales)}</p>
                </div>
                <p className="text-sm text-muted-foreground tabular-nums">
                  Sold {formatStock(s.packsSold, s.packsPerCarton)} · {Math.round(s.share * 100)}% of sales
                  {s.returnRate !== null && ` · ${Math.round(s.returnRate * 100)}% came back (sold ${Math.round((s.sellThrough ?? 0) * 100)}% of what went out)`}
                </p>
                {prev && (
                  <p className="text-sm tabular-nums">
                    <Change now={s.sales} before={b?.sales ?? 0} /> <span className="text-muted-foreground">· {formatStock(b?.packsSold ?? 0, s.packsPerCarton)} before</span>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
