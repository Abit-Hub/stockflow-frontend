"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { ClipboardList, Plus } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useBusiness } from "@/hooks/useBusiness";
import { productsApi } from "@/lib/api";
import { stockCountApi, type StockCount } from "@/lib/api/stockCount.api";
import { countLines, varianceText, type CountInput } from "@/lib/stockCount";
import { formatDate, formatStock } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import { Alert, Button, Card, EmptyState, Field, Input, PageHeader, Skeleton, useToast } from "@/components/ui";

const today = () => format(new Date(), "yyyy-MM-dd");

function CountForm({ onDone }: { onDone: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [values, setValues] = useState<Record<string, { cartons: string; loose: string }>>({});
  const [error, setError] = useState("");
  const { data, isLoading } = useQuery({ queryKey: ["products", "count-form"], queryFn: () => productsApi.getAll({ isActive: true, limit: 100 }) });
  const products = data?.data.products ?? [];

  const inputs: CountInput[] = products.map((p) => ({ productId: p.id, packsPerCarton: p.packsPerCarton ?? null, cartons: values[p.id]?.cartons ?? "", loose: values[p.id]?.loose ?? "" }));
  const lines = countLines(inputs);
  const set = (id: string, patch: Partial<{ cartons: string; loose: string }>) => setValues((v) => ({ ...v, [id]: { ...(v[id] ?? { cartons: "", loose: "" }), ...patch } }));

  const save = useMutation({
    mutationFn: () => stockCountApi.create({ date, note: note.trim() || undefined, lines }),
    onSuccess: async () => {
      toast.success("Count recorded");
      await queryClient.invalidateQueries({ queryKey: ["stock-counts"] });
      onDone();
    },
    onError: (err) => setError(getApiError(err)),
  });

  return (
    <Card className="space-y-4 p-5">
      <h2 className="font-display text-lg font-bold">Record a count</h2>
      <p className="text-sm text-muted-foreground">Count what is in the store. Leave a size blank if you did not count it; type 0 if there is none.</p>
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Counted on" required><Input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Note"><Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Weekly count" /></Field>
      </div>
      {isLoading ? (
        <Skeleton className="h-40 rounded-lg" />
      ) : (
        <ul className="space-y-3">
          {products.map((p) => (
            <li key={p.id} className="grid grid-cols-[1fr_6rem_6rem] items-end gap-3">
              <p className="min-h-11 content-center font-semibold">{p.name}{p.packsPerCarton ? <span className="font-normal text-muted-foreground"> · {p.packsPerCarton} per carton</span> : null}</p>
              <Field label="Cartons"><Input inputMode="numeric" value={values[p.id]?.cartons ?? ""} onChange={(e) => set(p.id, { cartons: e.target.value })} /></Field>
              <Field label="Loose packs"><Input inputMode="numeric" value={values[p.id]?.loose ?? ""} onChange={(e) => set(p.id, { loose: e.target.value })} /></Field>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => { setError(""); save.mutate(); }} loading={save.isPending} disabled={lines.length === 0 || !date}>Save this count</Button>
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
      </div>
    </Card>
  );
}

function CountCard({ c, perCarton }: { c: StockCount; perCarton: Record<string, number | null> }) {
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-border px-4 py-3">
        <h3 className="font-display text-lg font-bold">{formatDate(c.date)}{c.opening && <span className="ml-2 text-sm font-normal text-muted-foreground">Starting stock</span>}</h3>
        <p className="text-sm text-muted-foreground">
          {c.location.name}{!c.opening && c.since && ` · compared with the count of ${formatDate(c.since)}`}{c.note && ` · ${c.note}`}
        </p>
      </div>
      {c.opening ? (
        <ul className="divide-y divide-border tabular-nums">
          {c.lines.map((l) => (
            <li key={l.productId} className="flex justify-between px-4 py-2"><span className="font-semibold">{l.product.name}</span><span>{formatStock(l.packs, perCarton[l.productId])}</span></li>
          ))}
        </ul>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left">
            <thead>
              <tr className="text-sm text-muted-foreground">
                <th scope="col" className="px-4 py-2 font-medium">Size</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">Last count</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">Made</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">Gone out</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">Should be</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">Counted</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">Difference</th>
              </tr>
            </thead>
            <tbody>
              {c.rows.map((r) => {
                const pc = perCarton[r.productId];
                return (
                  <tr key={r.productId} className="border-t border-border tabular-nums">
                    <th scope="row" className="px-4 py-2 font-semibold">{r.name}</th>
                    <td className="px-2 py-2 text-right">{formatStock(r.previous, pc)}</td>
                    <td className="px-2 py-2 text-right">{formatStock(r.produced, pc)}</td>
                    <td className="px-2 py-2 text-right">{formatStock(r.takenOut, pc)}</td>
                    <td className="px-2 py-2 text-right">{formatStock(r.expected, pc)}</td>
                    <td className="px-2 py-2 text-right font-semibold">{formatStock(r.counted, pc)}</td>
                    <td className={`px-4 py-2 text-right font-semibold ${r.variance < 0 ? "text-danger" : r.variance > 0 ? "text-warning-soft-foreground" : "text-success-soft-foreground"}`}>{varianceText(r.variance)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="px-4 py-3 text-sm text-muted-foreground">Should be = last count + made − gone out (loaded minus what came back). Short means fewer in the store than the books say.</p>
        </div>
      )}
    </Card>
  );
}

export default function StockCountsPage() {
  const { user } = useAuth();
  const { isDistribution, isLoading: loadingBusiness } = useBusiness();
  const [adding, setAdding] = useState(false);
  const isOwner = user?.role === "OWNER";
  const counts = useQuery({ queryKey: ["stock-counts"], queryFn: stockCountApi.list, enabled: isDistribution });
  const products = useQuery({ queryKey: ["products", "count-form"], queryFn: () => productsApi.getAll({ isActive: true, limit: 100 }), enabled: isDistribution });
  const perCarton = Object.fromEntries((products.data?.data.products ?? []).map((p) => [p.id, p.packsPerCarton ?? null]));

  if (loadingBusiness) return <Skeleton className="h-64 rounded-lg" />;
  if (!isDistribution) return <Alert tone="info" title="Stock counts are for distribution businesses" />;

  const list = [...(counts.data ?? [])].reverse();

  return (
    <div className="space-y-5">
      <PageHeader
        title="Stock counts"
        description="A count of what is in the store, compared with what the books say should be there."
        actions={isOwner && !adding ? <Button onClick={() => setAdding(true)}><Plus /> Record a count</Button> : undefined}
      />
      {adding && <CountForm onDone={() => setAdding(false)} />}
      {counts.error && <Alert tone="danger" onRetry={() => counts.refetch()}>{getApiError(counts.error)}</Alert>}
      {counts.isLoading ? (
        <Skeleton className="h-48 rounded-lg" />
      ) : list.length === 0 ? (
        <Card>
          <EmptyState icon={<ClipboardList />} title="No counts yet" hint={isOwner ? "Count the store once to set the starting stock. Each later count is compared with it." : "The owner records the weekly count."} />
        </Card>
      ) : (
        <div className="space-y-4">{list.map((c) => <CountCard key={c.id} c={c} perCarton={perCarton} />)}</div>
      )}
    </div>
  );
}
