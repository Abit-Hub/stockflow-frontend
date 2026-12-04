"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { transferApi } from "@/lib/api";
import { formatDateTime, formatStock } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import { PackQuantity } from "@/components/products/PackQuantity";
import { TransferStatusBadge } from "@/components/transfers/status";
import { Alert, Button, Card, ConfirmDialog, Field, Input, PageHeader, Skeleton, useToast } from "@/components/ui";

export default function TransferPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["transfer", id], queryFn: () => transferApi.get(id) });
  const [got, setGot] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);

  const done = (msg: string) => { toast.success(msg); qc.invalidateQueries({ queryKey: ["transfer", id] }); qc.invalidateQueries({ queryKey: ["transfers"] }); };
  const receive = useMutation({
    mutationFn: () => {
      const t = q.data!;
      return transferApi.receive(id, {
        lines: t.lines.map((l) => ({ productId: l.productId, packs: got[l.productId] === undefined ? l.packsSent : Number(got[l.productId] || 0) })),
        note: note.trim() || undefined,
      });
    },
    onSuccess: () => done("Transfer received"),
    onError: (e) => toast.error(getApiError(e)),
  });
  const cancel = useMutation({ mutationFn: () => transferApi.cancel(id), onSuccess: () => done("Transfer cancelled, packs returned"), onError: (e) => toast.error(getApiError(e)) });

  if (q.isLoading) return <Skeleton className="h-64 rounded-lg" />;
  if (!q.data) return <Alert tone="danger" onRetry={() => q.refetch()}>{getApiError(q.error)}</Alert>;
  const t = q.data;

  const bound = user?.role !== "OWNER" ? user?.locationId : null;
  const canReceive = t.status === "IN_TRANSIT" && (!bound || bound === t.toLocationId);
  const canCancel = t.status === "IN_TRANSIT" && (!bound || bound === t.fromLocationId);
  const count = (lineId: string, sent: number) => (got[lineId] === undefined ? sent : Number(got[lineId] || 0));
  const short = t.lines.some((l) => count(l.productId, l.packsSent) < l.packsSent);
  const over = t.lines.some((l) => count(l.productId, l.packsSent) > l.packsSent);

  return (
    <div className="space-y-5">
      <Link href="/dashboard/transfers" className="inline-flex min-h-11 items-center gap-1 text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Transfers
      </Link>
      <PageHeader
        title={t.number}
        description={`${t.fromLocation.name} → ${t.toLocation.name}`}
        actions={<TransferStatusBadge status={t.status} />}
      />
      <Card className="space-y-1 p-5">
        <p className="flex items-center gap-1 font-semibold">{t.fromLocation.name} <ArrowRight className="size-4" aria-hidden /> {t.toLocation.name}</p>
        <p className="text-muted-foreground">Sent {formatDateTime(t.sentAt)} by {t.createdBy.name}</p>
        {t.receivedAt && <p className="text-muted-foreground">Received {formatDateTime(t.receivedAt)} by {t.receivedBy?.name}</p>}
        {t.note && <p>Note: {t.note}</p>}
        {t.receiveNote && <p>On arrival: {t.receiveNote}</p>}
      </Card>

      <Card>
        <ul className="divide-y divide-border">
          {t.lines.map((l) => {
            const missing = l.packsReceived !== null ? l.packsSent - l.packsReceived : 0;
            return (
              <li key={l.id} className="space-y-2 px-4 py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold">{l.product.name}</p>
                  <p className="tabular-nums">Sent {formatStock(l.packsSent, l.product.packsPerCarton)}</p>
                </div>
                {t.status === "RECEIVED" && (
                  <p className={missing > 0 ? "text-warning-soft-foreground" : "text-muted-foreground"}>
                    Received {formatStock(l.packsReceived ?? 0, l.product.packsPerCarton)}
                    {missing > 0 && ` · ${formatStock(missing, l.product.packsPerCarton)} missing`}
                  </p>
                )}
                {canReceive && (
                  <Field label={`Received ${l.product.name}`} hint="Change only if fewer arrived.">
                    <PackQuantity
                      value={got[l.productId] ?? String(l.packsSent)}
                      onChange={(v) => setGot((g) => ({ ...g, [l.productId]: v }))}
                      packsPerCarton={l.product.packsPerCarton}
                      min={0}
                    />
                  </Field>
                )}
              </li>
            );
          })}
        </ul>
      </Card>

      {canReceive && (
        <Card className="space-y-3 p-5">
          {short && (
            <Field label="What happened to the missing packs?" required>
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Damaged on the road, short-loaded…" maxLength={300} />
            </Field>
          )}
          {over && <Alert tone="danger">You cannot receive more than was sent.</Alert>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {canCancel && <Button variant="secondary" onClick={() => setConfirmCancel(true)}>Cancel transfer</Button>}
            <Button onClick={() => receive.mutate()} loading={receive.isPending} disabled={over || (short && !note.trim())}>
              Confirm received
            </Button>
          </div>
        </Card>
      )}
      {!canReceive && canCancel && (
        <div className="flex justify-end"><Button variant="secondary" onClick={() => setConfirmCancel(true)}>Cancel transfer</Button></div>
      )}

      <ConfirmDialog
        open={confirmCancel}
        title="Cancel this transfer?"
        message={`The packs go back to ${t.fromLocation.name}.`}
        confirmLabel="Cancel transfer"
        onConfirm={() => { setConfirmCancel(false); cancel.mutate(); }}
        onCancel={() => setConfirmCancel(false)}
      />
    </div>
  );
}
