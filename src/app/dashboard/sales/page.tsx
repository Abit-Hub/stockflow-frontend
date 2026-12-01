"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Printer } from "lucide-react";
import { useDebounce } from "@/hooks/useDebounce";
import { salesApi } from "@/lib/api";
import { formatDateTime, formatNaira, label, pluralize, PAYMENT_LABELS } from "@/lib/format";
import { cn, getApiError } from "@/lib/utils";
import type { Sale, SaleSummary } from "@/types";
import {
  Alert,
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  Field,
  FilterChips,
  Input,
  PageHeader,
  Pagination,
  SearchInput,
  Sheet,
  Skeleton,
  StatCard,
  Textarea,
  useToast,
  type Column,
} from "@/components/ui";
import PrintReceiptModal from "@/components/PrintReceiptModal";
import { useAuth } from "@/hooks/useAuth";
import { ShoppingCart } from "lucide-react";

type Preset = "today" | "yesterday" | "week" | "month" | "all" | "custom";
type Status = "active" | "void" | "all";
const PAGE_SIZE = 20;

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

/** Local-day boundaries as ISO timestamps, so "Today" means the shop's day, not UTC's. */
function presetRange(preset: Preset, from: string, to: string): { startDate?: string; endDate?: string } {
  const now = new Date();
  switch (preset) {
    case "today":
      return { startDate: startOfDay(now).toISOString(), endDate: endOfDay(now).toISOString() };
    case "yesterday": {
      const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      return { startDate: startOfDay(y).toISOString(), endDate: endOfDay(y).toISOString() };
    }
    case "week": {
      // Monday to now
      const back = (now.getDay() + 6) % 7;
      const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
      return { startDate: mon.toISOString(), endDate: endOfDay(now).toISOString() };
    }
    case "month":
      return { startDate: new Date(now.getFullYear(), now.getMonth(), 1).toISOString(), endDate: endOfDay(now).toISOString() };
    case "custom": {
      const start = from ? startOfDay(new Date(from + "T00:00:00")) : undefined;
      const end = to ? endOfDay(new Date(to + "T00:00:00")) : undefined;
      return { startDate: start?.toISOString(), endDate: end?.toISOString() };
    }
    default:
      return {};
  }
}

const PRESET_NAMES: Record<Preset, string> = {
  today: "Today",
  yesterday: "Yesterday",
  week: "This week",
  month: "This month",
  all: "All time",
  custom: "Custom dates",
};

export default function SalesPage() {
  const toast = useToast();
  const { user } = useAuth();
  const canSeeProfit = user?.role === "OWNER" || user?.role === "MANAGER";

  const [preset, setPreset] = useState<Preset>("today");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [payment, setPayment] = useState<"all" | "CASH" | "TRANSFER" | "POS">("all");
  const [status, setStatus] = useState<Status>("active");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search);

  const [sales, setSales] = useState<Sale[]>([]);
  const [summary, setSummary] = useState<SaleSummary | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [version, setVersion] = useState(0); // bump to refetch after a void
  const requestId = useRef(0);

  const [selected, setSelected] = useState<Sale | null>(null);
  const [printSale, setPrintSale] = useState<Sale | null>(null);

  const range = presetRange(preset, from, to);
  const { startDate, endDate } = range;

  const load = useCallback(async () => {
    void version; // a bumped version (after a void) makes this callback, and so the list, reload
    const id = ++requestId.current;
    setFetching(true);
    setLoadError("");
    try {
      const res = await salesApi.getAll({
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch.trim() || undefined,
        startDate,
        endDate,
        paymentMethod: payment === "all" ? undefined : payment,
        status,
      });
      if (id !== requestId.current) return;
      setSales(res.data.sales);
      setTotal(res.data.pagination.total);
    } catch (err) {
      if (id === requestId.current) setLoadError(getApiError(err));
    } finally {
      if (id === requestId.current) {
        setFetching(false);
        setLoading(false);
      }
    }
  }, [page, debouncedSearch, startDate, endDate, payment, status, version]);

  useEffect(() => {
    load();
  }, [load]);

  // The totals follow the date range only
  useEffect(() => {
    salesApi
      .getSummary({ startDate, endDate })
      .then((r) => setSummary(r.data))
      .catch(() => setSummary(null));
  }, [startDate, endDate, version]);

  const change = (apply: () => void) => {
    apply();
    setPage(1);
  };

  const openSale = async (sale: Sale) => {
    setSelected(sale); // show what we have at once, then fill in items
    try {
      const res = await salesApi.getById(sale.id);
      setSelected(res.data.sale);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const voidSale = async (id: string, reason: string) => {
    try {
      await salesApi.void(id, reason);
      toast.success("Sale voided and stock put back");
      setSelected(null);
      setVersion((v) => v + 1);
      return true;
    } catch (err) {
      toast.error(getApiError(err));
      return false;
    }
  };

  const columns: Column<Sale>[] = [
    {
      key: "when",
      header: "Sale",
      cell: (s) => (
        <div>
          <p className={cn("font-semibold", s.isVoid && "line-through")}>{s.invoiceNumber}</p>
          <p className="text-sm text-muted-foreground">{formatDateTime(s.createdAt)}</p>
        </div>
      ),
    },
    { key: "items", header: "Items", cell: (s) => (s.items ? pluralize(s.items.length, "item") : "") },
    { key: "pay", header: "Paid by", cell: (s) => label(PAYMENT_LABELS, s.paymentMethod) },
    {
      key: "total",
      header: "Total",
      align: "right",
      cell: (s) => <span className={cn("font-bold tabular-nums", s.isVoid && "line-through")}>{formatNaira(s.total)}</span>,
    },
    {
      key: "profit",
      header: "Profit",
      align: "right",
      hidden: !canSeeProfit,
      cell: (s) => <span className="tabular-nums text-success-soft-foreground">{formatNaira(s.totalProfit)}</span>,
    },
    { key: "cashier", header: "Cashier", cell: (s) => s.cashier.name },
    { key: "status", header: "Status", cell: (s) => (s.isVoid ? <Badge tone="danger">Voided</Badge> : null) },
  ];

  const periodName =
    preset === "custom" ? (from || to ? `${from || "the start"} to ${to || "today"}` : "Custom dates") : PRESET_NAMES[preset];

  return (
    <div className="space-y-5">
      <PageHeader title="Sales" description={`Showing ${periodName.toLowerCase()}.`} />

      {/* Totals for the period */}
      <div className={cn("grid gap-3", canSeeProfit ? "grid-cols-2 lg:grid-cols-3" : "grid-cols-2")}>
        {summary ? (
          <>
            <StatCard label="Takings" value={formatNaira(summary.totalSales)} />
            <StatCard label="Sales" value={summary.totalTransactions} note={`Average ${formatNaira(summary.averageTransaction)}`} />
            {canSeeProfit && <StatCard label="Profit" value={formatNaira(summary.totalProfit)} tone="success" />}
          </>
        ) : (
          Array.from({ length: canSeeProfit ? 3 : 2 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)
        )}
      </div>

      {/* Filters */}
      <Card className="space-y-3 p-4">
        <FilterChips
          label="Period"
          value={preset}
          onChange={(v) => change(() => setPreset(v))}
          options={(["today", "yesterday", "week", "month", "all", "custom"] as Preset[]).map((p) => ({ value: p, label: PRESET_NAMES[p] }))}
        />
        {preset === "custom" && (
          <div className="grid grid-cols-2 gap-3 sm:max-w-md">
            <Field label="From">
              <Input type="date" value={from} max={to || undefined} onChange={(e) => change(() => setFrom(e.target.value))} />
            </Field>
            <Field label="To">
              <Input type="date" value={to} min={from || undefined} onChange={(e) => change(() => setTo(e.target.value))} />
            </Field>
          </div>
        )}
        <div className="flex flex-col gap-3">
          <SearchInput
            className="sm:max-w-md"
            aria-label="Search by receipt number or customer"
            placeholder="Receipt number or customer"
            value={search}
            onChange={(v) => change(() => setSearch(v))}
          />
          <FilterChips
            label="Paid by"
            value={payment}
            onChange={(v) => change(() => setPayment(v))}
            options={[
              { value: "all", label: "Any payment" },
              { value: "CASH", label: "Cash" },
              { value: "TRANSFER", label: "Bank transfer" },
              { value: "POS", label: "Card machine" },
            ]}
          />
          <FilterChips
            label="Status"
            value={status}
            onChange={(v) => change(() => setStatus(v))}
            options={[
              { value: "active", label: "Completed" },
              { value: "void", label: "Voided" },
              { value: "all", label: "Both" },
            ]}
          />
        </div>
      </Card>

      {loadError && (
        <Alert tone="danger" title="Could not load sales" onRetry={load}>
          {loadError}
        </Alert>
      )}

      <Card className="overflow-hidden">
        <DataTable
          caption="Sales"
          columns={columns}
          rows={sales}
          rowKey={(s) => s.id}
          loading={loading}
          fetching={fetching}
          onRowClick={openSale}
          empty={
            <EmptyState
              icon={<ShoppingCart />}
              title={preset === "today" && !debouncedSearch ? "No sales yet today" : "No sales match"}
              hint={preset === "today" ? "Sales appear here as soon as they are rung up." : "Try a longer period or clear the search."}
            />
          }
          card={(s) => (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className={cn("text-lg font-bold tabular-nums", s.isVoid && "line-through")}>{formatNaira(s.total)}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {label(PAYMENT_LABELS, s.paymentMethod)} · {s.cashier.name}
                </p>
                <p className="text-sm text-muted-foreground">
                  {s.invoiceNumber} · {formatDateTime(s.createdAt)}
                </p>
              </div>
              {s.isVoid && <Badge tone="danger">Voided</Badge>}
            </div>
          )}
        />
        <Pagination page={page} limit={PAGE_SIZE} total={total} onPageChange={setPage} disabled={fetching} />
      </Card>

      <SaleSheet
        sale={selected}
        canSeeProfit={canSeeProfit}
        onClose={() => setSelected(null)}
        onPrint={(s) => setPrintSale(s)}
        onVoid={voidSale}
      />
      {printSale && <PrintReceiptModal sale={printSale} onClose={() => setPrintSale(null)} />}
    </div>
  );
}

function SaleSheet({
  sale,
  canSeeProfit,
  onClose,
  onPrint,
  onVoid,
}: {
  sale: Sale | null;
  canSeeProfit: boolean;
  onClose: () => void;
  onPrint: (s: Sale) => void;
  onVoid: (id: string, reason: string) => Promise<boolean>;
}) {
  const [voiding, setVoiding] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const reasonOk = reason.trim().length >= 5;
  // Wide screens get a side panel, phones a bottom sheet
  const [side, setSide] = useState<"bottom" | "right">("bottom");
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const set = () => setSide(mq.matches ? "right" : "bottom");
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  const close = () => {
    setVoiding(false);
    setReason("");
    onClose();
  };

  return (
    <Sheet open={!!sale} onOpenChange={(o) => !o && close()} title={sale?.invoiceNumber ?? "Sale"} side={side}>
      {sale && (
        <div className="space-y-5">
          <div>
            <p className={cn("font-display text-4xl font-extrabold tabular-nums tracking-tight", sale.isVoid && "line-through")}>
              {formatNaira(sale.total)}
            </p>
            <p className="mt-1 text-muted-foreground">
              {formatDateTime(sale.createdAt)} · {sale.cashier.name}
            </p>
            {sale.isVoid && (
              <Badge tone="danger" className="mt-2">
                Voided, stock was put back
              </Badge>
            )}
          </div>

          <ul className="divide-y divide-border rounded-lg border border-border">
            {sale.items?.map((it) => (
              <li key={it.id} className="flex items-start justify-between gap-3 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="font-semibold">{it.product.name}</p>
                  <p className="text-sm text-muted-foreground tabular-nums">
                    {it.quantity} × {formatNaira(it.unitPrice)}
                  </p>
                </div>
                <p className="font-semibold tabular-nums">{formatNaira(it.subtotal)}</p>
              </li>
            )) ?? <Skeleton className="h-20" />}
          </ul>

          <dl className="space-y-1.5">
            <Line k="Subtotal" v={formatNaira(sale.subtotal)} />
            {Number(sale.discount) > 0 && <Line k="Discount" v={`-${formatNaira(sale.discount)}`} />}
            <Line k="Paid by" v={label(PAYMENT_LABELS, sale.paymentMethod)} />
            {sale.amountTendered != null && <Line k="Cash received" v={formatNaira(sale.amountTendered)} />}
            {sale.changeGiven != null && Number(sale.changeGiven) > 0 && <Line k="Change given" v={formatNaira(sale.changeGiven)} />}
            {canSeeProfit && sale.totalProfit !== undefined && <Line k="Profit" v={formatNaira(sale.totalProfit)} />}
            {sale.customerName && <Line k="Customer" v={sale.customerName} />}
            {sale.customerPhone && <Line k="Phone" v={sale.customerPhone} />}
          </dl>

          <Button block size="lg" onClick={() => onPrint(sale)} disabled={!sale.items}>
            <Printer /> Print receipt
          </Button>

          {!sale.isVoid && !voiding && (
            <Button block variant="danger-soft" onClick={() => setVoiding(true)}>
              Void this sale
            </Button>
          )}
          {voiding && (
            <div className="space-y-3 rounded-lg border border-danger/40 bg-danger-soft p-4">
              <p className="text-danger-soft-foreground">
                Voiding cancels this sale and puts every item back in stock. It cannot be undone.
              </p>
              <Field label="Why is it being voided?" hint="At least 5 characters.">
                <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={200} data-autofocus />
              </Field>
              <div className="flex gap-2">
                <Button
                  variant="danger"
                  loading={busy}
                  disabled={!reasonOk}
                  onClick={async () => {
                    setBusy(true);
                    const ok = await onVoid(sale.id, reason.trim());
                    setBusy(false);
                    if (ok) close();
                  }}
                >
                  Void sale
                </Button>
                <Button variant="secondary" onClick={() => { setVoiding(false); setReason(""); }}>
                  Keep sale
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="text-right font-semibold tabular-nums">{v}</dd>
    </div>
  );
}
