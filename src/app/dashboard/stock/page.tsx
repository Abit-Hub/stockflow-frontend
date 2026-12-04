"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PackageOpen } from "lucide-react";
import { useDebounce } from "@/hooks/useDebounce";
import { stockApi } from "@/lib/api";
import { formatDateTime, label, STOCK_TYPE_LABELS } from "@/lib/format";
import { cn, getApiError } from "@/lib/utils";
import type { StockLog } from "@/types";
import {
  Alert,
  Badge,
  Card,
  DataTable,
  EmptyState,
  FilterChips,
  PageHeader,
  Pagination,
  SearchInput,
  type Column,
} from "@/components/ui";

const PAGE_SIZE = 50;
type TypeFilter = "all" | "IN" | "OUT" | "ADJUSTMENT";
const TONE = { IN: "success", OUT: "danger", ADJUSTMENT: "info", TRANSFER: "warning" } as const;

/** "+12" / "-3" with an explicit sign, so direction never depends on colour. */
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

export default function StockPage() {
  const [logs, setLogs] = useState<StockLog[]>([]);
  const [type, setType] = useState<TypeFilter>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState("");
  const debouncedSearch = useDebounce(search);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setFetching(true);
    setError("");
    try {
      const res = await stockApi.getLogs({
        page,
        limit: PAGE_SIZE,
        type: type === "all" ? undefined : type,
        search: debouncedSearch.trim() || undefined,
      });
      if (id !== requestId.current) return;
      setLogs(res.data.logs);
      setTotal(res.data.pagination.total);
    } catch (err) {
      if (id === requestId.current) setError(getApiError(err));
    } finally {
      if (id === requestId.current) {
        setFetching(false);
        setLoading(false);
      }
    }
  }, [page, type, debouncedSearch]);

  useEffect(() => {
    load();
  }, [load]);

  const typeBadge = (l: StockLog) => <Badge tone={TONE[l.type]}>{label(STOCK_TYPE_LABELS, l.type)}</Badge>;
  const change = (l: StockLog) => (
    <span className={cn("font-bold tabular-nums", l.quantity > 0 ? "text-success-soft-foreground" : "text-danger-soft-foreground")}>
      {signed(l.quantity)}
    </span>
  );

  const columns: Column<StockLog>[] = [
    { key: "when", header: "When", cell: (l) => <span className="text-sm">{formatDateTime(l.createdAt)}</span> },
    {
      key: "product",
      header: "Product",
      cell: (l) => (
        <div>
          <p className="font-semibold">{l.product.name}</p>
          <p className="text-sm text-muted-foreground">{l.product.sku}</p>
        </div>
      ),
    },
    { key: "type", header: "What happened", cell: typeBadge },
    { key: "location", header: "Where", cell: (l) => <span className="text-sm">{l.location?.name ?? "—"}</span> },
    { key: "qty", header: "Change", align: "right", cell: change },
    {
      key: "levels",
      header: "Stock",
      align: "right",
      cell: (l) => (
        <span className="tabular-nums">
          {l.previousQty} → <strong>{l.newQty}</strong>
        </span>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      cell: (l) => (
        <div>
          <p>{l.reason}</p>
          {l.notes && <p className="text-sm text-muted-foreground">{l.notes}</p>}
        </div>
      ),
    },
    { key: "user", header: "By", cell: (l) => l.user.name },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Stock history" description="Every time stock went up or down, and why." />

      <Card className="space-y-3 p-4">
        <SearchInput
          className="sm:max-w-md"
          aria-label="Search by product, SKU or reason"
          placeholder="Search by product, SKU or reason"
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
        />
        <FilterChips
          label="What happened"
          value={type}
          onChange={(v) => {
            setType(v);
            setPage(1);
          }}
          options={[
            { value: "all", label: "Everything" },
            { value: "IN", label: "Stock in" },
            { value: "OUT", label: "Stock out" },
            { value: "ADJUSTMENT", label: "Counts and fixes" },
          ]}
        />
      </Card>

      {error && (
        <Alert tone="danger" title="Could not load stock history" onRetry={load}>
          {error}
        </Alert>
      )}

      <Card className="overflow-hidden">
        <DataTable
          caption="Stock history"
          columns={columns}
          rows={logs}
          rowKey={(l) => l.id}
          loading={loading}
          fetching={fetching}
          empty={<EmptyState icon={<PackageOpen />} title="No stock changes found" hint="Sales, restocks and counts show up here." />}
          card={(l) => (
            <div className="space-y-1.5">
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold">{l.product.name}</p>
                {change(l)}
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                {typeBadge(l)}
                <span className="tabular-nums">
                  {l.previousQty} → {l.newQty}
                </span>
              </div>
              <p className="text-sm">{l.reason}</p>
              <p className="text-sm text-muted-foreground">
                {formatDateTime(l.createdAt)} · {l.user.name}
              </p>
            </div>
          )}
        />
        <Pagination page={page} limit={PAGE_SIZE} total={total} onPageChange={setPage} disabled={fetching} />
      </Card>
    </div>
  );
}
