"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Factory, Plus, ShoppingBasket } from "lucide-react";
import { useBusiness } from "@/hooks/useBusiness";
import { locationsApi, productionApi } from "@/lib/api";
import { formatDate, formatNaira } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import type { RawMaterial } from "@/types";
import { Alert, Badge, Button, Card, EmptyState, Field, Input, Modal, MoneyInput, PageHeader, Select, Skeleton, useToast } from "@/components/ui";

const pct = (n: number | null) => (n === null ? "—" : `${Math.round(n * 100)}%`);
const num = (n: number | string) => Number(n).toLocaleString("en-NG", { maximumFractionDigits: 3 });

export default function ProductionPage() {
  const { isDistribution, isLoading } = useBusiness();
  const qc = useQueryClient();
  const materials = useQuery({ queryKey: ["materials"], queryFn: productionApi.materials, enabled: isDistribution });
  const batches = useQuery({ queryKey: ["batches"], queryFn: productionApi.batches, enabled: isDistribution });
  const [adding, setAdding] = useState(false);
  const [buying, setBuying] = useState<RawMaterial | null>(null);

  if (isLoading) return <Skeleton className="h-48 rounded-lg" />;
  if (!isDistribution) return <Alert tone="info" title="Production is for distribution businesses">Switch to Distribution under Settings.</Alert>;
  const refresh = () => { qc.invalidateQueries({ queryKey: ["materials"] }); qc.invalidateQueries({ queryKey: ["batches"] }); };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Production"
        description="Raw materials, batches, and what each pack really costs to make."
        actions={<Button asChild><Link href="/dashboard/production/new"><Factory /> New batch</Link></Button>}
      />

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold">Raw materials</h2>
          <Button variant="secondary" onClick={() => setAdding(true)}><Plus /> Add material</Button>
        </div>
        {materials.error && <Alert tone="danger" onRetry={() => materials.refetch()}>{getApiError(materials.error)}</Alert>}
        {materials.isLoading ? <Skeleton className="h-32 rounded-lg" /> : materials.data?.length === 0 ? (
          <Card><EmptyState title="No materials yet" hint="Add raw cotton, nylon, cartons and labels, then record what you buy." /></Card>
        ) : (
          <Card>
            <ul className="divide-y divide-border">
              {materials.data?.filter((m) => m.isActive).map((m) => (
                <li key={m.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold">
                      {m.name} {m.isMain && <Badge tone="info">Main</Badge>} {m.low && <Badge tone="warning">Running low</Badge>}
                    </p>
                    <p className="text-muted-foreground">
                      {m.levels.length === 0 ? "None bought yet" : m.levels.map((l) => `${l.location.name}: ${num(l.qty)} ${m.unit} at ${formatNaira(l.avgCost)}`).join(" · ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold tabular-nums">{num(m.onHand)} {m.unit}</span>
                    <Button variant="secondary" size="sm" onClick={() => setBuying(m)}><ShoppingBasket /> Record purchase</Button>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">Recent batches</h2>
        {batches.isLoading ? <Skeleton className="h-32 rounded-lg" /> : batches.data?.length === 0 ? (
          <Card><EmptyState title="No batches yet" hint="A batch records what went in and how many packs came out." /></Card>
        ) : (
          <Card>
            <ul className="divide-y divide-border">
              {batches.data?.map((b) => (
                <li key={b.id}>
                  <Link href={`/dashboard/production/${b.id}`} className="flex flex-col gap-1 px-4 py-3 hover:bg-muted/50 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-semibold">
                        {b.number} {b.status === "VOID" && <Badge tone="neutral">Voided</Badge>} {b.belowUsual && <Badge tone="warning">Low yield</Badge>}
                      </p>
                      <p className="text-muted-foreground">{formatDate(b.date)} · {b.location.name} · {b.outputs.map((o) => `${o.product.name} ${num(o.packs)}`).join(", ")}</p>
                    </div>
                    <p className="text-sm tabular-nums text-muted-foreground sm:text-right">{formatNaira(b.totalCost)} · yield {pct(b.yield)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </section>

      {adding && <AddMaterial onClose={() => setAdding(false)} onDone={() => { setAdding(false); refresh(); }} />}
      {buying && <Purchase material={buying} onClose={() => setBuying(null)} onDone={() => { setBuying(null); refresh(); }} />}
    </div>
  );
}

function AddMaterial({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ name: "", unit: "kg", isMain: false, reorderLevel: "" });
  const m = useMutation({
    mutationFn: () => productionApi.addMaterial({ name: f.name.trim(), unit: f.unit.trim(), isMain: f.isMain, reorderLevel: f.reorderLevel ? Number(f.reorderLevel) : null }),
    onSuccess: () => { toast.success("Material added"); onDone(); },
  });
  const weight = ["kg", "g"].includes(f.unit.trim().toLowerCase());
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title="Add material" description="Something you buy and use up, like raw cotton or nylon." size="md">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
        {m.error && <Alert tone="danger">{getApiError(m.error)}</Alert>}
        <Field label="Name" required><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required minLength={2} maxLength={80} data-autofocus /></Field>
        <Field label="Counted in" hint="kg, g, pcs, rolls…" required><Input value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} required maxLength={20} /></Field>
        <Field label="Warn me when it falls to (optional)"><Input type="number" min={0} value={f.reorderLevel} onChange={(e) => setF({ ...f, reorderLevel: e.target.value })} /></Field>
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" className="size-5" checked={f.isMain} disabled={!weight} onChange={(e) => setF({ ...f, isMain: e.target.checked })} />
          <span>This is the main material (raw cotton). Yield is measured against it.{!weight && " Needs kg or g."}</span>
        </label>
        <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={m.isPending}>Add material</Button>
        </div>
      </form>
    </Modal>
  );
}

function Purchase({ material, onClose, onDone }: { material: RawMaterial; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const locations = useQuery({ queryKey: ["locations"], queryFn: locationsApi.getAll });
  const clientId = useMemo(() => crypto.randomUUID(), []);
  const [f, setF] = useState({ qty: "", unitCost: "", supplier: "", locationId: "" });
  const place = locations.data?.filter((l) => l.isActive) ?? [];
  const m = useMutation({
    mutationFn: () => productionApi.buy({ clientId, materialId: material.id, qty: Number(f.qty), unitCost: Number(f.unitCost), supplier: f.supplier.trim() || undefined, locationId: f.locationId || undefined }),
    onSuccess: () => { toast.success("Purchase recorded"); onDone(); },
  });
  const total = Number(f.qty) * Number(f.unitCost);
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={`Buy ${material.name}`} description="The average cost updates as you buy." size="md">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
        {m.error && <Alert tone="danger">{getApiError(m.error)}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`How many (${material.unit})`} required><Input type="number" inputMode="decimal" min={0.001} step="any" value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} required data-autofocus /></Field>
          <Field label={`Cost per ${material.unit}`} required><MoneyInput value={f.unitCost} onChange={(e) => setF({ ...f, unitCost: e.target.value })} required /></Field>
        </div>
        {total > 0 && <p className="text-muted-foreground">Total {formatNaira(total)}</p>}
        <Field label="Supplier (optional)"><Input value={f.supplier} onChange={(e) => setF({ ...f, supplier: e.target.value })} maxLength={100} /></Field>
        {place.length > 1 && (
          <Field label="Received at">
            <Select value={f.locationId} onChange={(e) => setF({ ...f, locationId: e.target.value })}>
              <option value="">Main location</option>
              {place.filter((l) => !l.isDefault).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </Select>
          </Field>
        )}
        <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={m.isPending} disabled={!(Number(f.qty) > 0) || f.unitCost === ""}>Record purchase</Button>
        </div>
      </form>
    </Modal>
  );
}
