"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { productionApi } from "@/lib/api";
import { formatDate, formatNaira, formatStock } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import { Alert, Badge, Button, Card, Field, Input, Modal, PageHeader, Skeleton, useToast } from "@/components/ui";

const pct = (n: number | null) => (n === null ? "—" : `${Math.round(n * 100)}%`);

export default function BatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["batch", id], queryFn: () => productionApi.batch(id) });
  const [voiding, setVoiding] = useState(false);
  const [reason, setReason] = useState("");
  const m = useMutation({
    mutationFn: () => productionApi.voidBatch(id, reason.trim()),
    onSuccess: () => { toast.success("Batch voided"); setVoiding(false); qc.invalidateQueries({ queryKey: ["batch", id] }); qc.invalidateQueries({ queryKey: ["batches"] }); qc.invalidateQueries({ queryKey: ["materials"] }); },
  });

  if (q.isLoading) return <Skeleton className="h-64 rounded-lg" />;
  if (!q.data) return <Alert tone="danger" onRetry={() => q.refetch()}>{getApiError(q.error)}</Alert>;
  const b = q.data;

  return (
    <div className="space-y-5">
      <Link href="/dashboard/production" className="inline-flex min-h-11 items-center gap-1 text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Production
      </Link>
      <PageHeader
        title={b.number}
        description={`${formatDate(b.date)} · ${b.location.name} · by ${b.createdBy.name}`}
        actions={b.status === "VOID" ? <Badge tone="neutral">Voided</Badge> : user?.role === "OWNER" ? <Button variant="secondary" onClick={() => setVoiding(true)}>Void batch</Button> : undefined}
      />
      {b.status === "VOID" && <Alert tone="info" title="This batch was voided">{b.voidReason}</Alert>}

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4"><p className="text-muted-foreground">Total cost</p><p className="font-display text-xl font-bold tabular-nums">{formatNaira(b.totalCost)}</p></Card>
        <Card className="p-4"><p className="text-muted-foreground">Yield</p><p className="font-display text-xl font-bold tabular-nums">{pct(b.yield)}</p>{b.usualYield !== null && <p className="text-sm text-muted-foreground">Usually {pct(b.usualYield)}</p>}</Card>
        <Card className="p-4"><p className="text-muted-foreground">Other costs</p><p className="font-display text-xl font-bold tabular-nums">{formatNaira(b.otherCosts)}</p></Card>
      </div>
      {b.belowUsual && <Alert tone="warning" title="Yield is lower than usual">Less came out of the raw cotton than in earlier batches. Check for waste or a counting mistake.</Alert>}

      <Card>
        <h2 className="px-4 pt-4 font-display text-lg font-bold">Made</h2>
        <ul className="divide-y divide-border">
          {b.outputs.map((o) => (
            <li key={o.id} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3">
              <div>
                <p className="font-semibold">{o.product.name}</p>
                <p className="text-sm text-muted-foreground">{formatStock(o.packs, o.product.packsPerCarton)} · {o.gramsPerPack} g a pack</p>
              </div>
              <div className="text-right">
                <p className="font-semibold tabular-nums">{formatNaira(o.costPerPack)} a pack</p>
                <p className="text-sm text-muted-foreground tabular-nums">{formatNaira(o.allocatedCost)} of the cost</p>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <h2 className="px-4 pt-4 font-display text-lg font-bold">Used</h2>
        <ul className="divide-y divide-border">
          {b.inputs.map((i) => (
            <li key={i.id} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3">
              <p className="font-semibold">{i.material.name}</p>
              <p className="tabular-nums">{Number(i.qty).toLocaleString()} {i.material.unit} at {formatNaira(i.unitCost)} = {formatNaira(i.cost)}</p>
            </li>
          ))}
        </ul>
      </Card>

      <Modal open={voiding} onOpenChange={setVoiding} title="Void this batch?" description="The packs come back out of stock and the materials go back in. This only works while the packs are still here." size="md">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
          {m.error && <Alert tone="danger">{getApiError(m.error)}</Alert>}
          <Field label="Reason" required><Input value={reason} onChange={(e) => setReason(e.target.value)} required minLength={3} maxLength={300} data-autofocus /></Field>
          <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setVoiding(false)}>Keep it</Button>
            <Button type="submit" loading={m.isPending} disabled={reason.trim().length < 3}>Void batch</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
