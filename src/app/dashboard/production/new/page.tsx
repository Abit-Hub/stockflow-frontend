"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Factory, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { locationsApi, productionApi, productsApi } from "@/lib/api";
import { formatNaira } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import type { Product } from "@/types";
import { Alert, Button, Card, Field, IconButton, Input, MoneyInput, PageHeader, Select, useToast } from "@/components/ui";

interface Row { id: string; qty: string }

export default function NewBatchPage() {
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const materials = useQuery({ queryKey: ["materials"], queryFn: productionApi.materials });
  const locations = useQuery({ queryKey: ["locations"], queryFn: locationsApi.getAll });
  const [products, setProducts] = useState<Product[]>([]);
  const [pickedPlace, setPlace] = useState("");
  const [inputs, setInputs] = useState<Row[]>([]);
  const [outputs, setOutputs] = useState<Row[]>([]);
  const [other, setOther] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const clientId = useMemo(() => crypto.randomUUID(), []);

  useEffect(() => {
    productsApi.getAll({ isActive: true, limit: 100 }).then((r) => setProducts(r.data.products)).catch((e) => setError(getApiError(e)));
  }, []);

  const places = locations.data?.filter((l) => l.isActive) ?? [];
  const bound = user?.role !== "OWNER" ? user?.locationId ?? "" : "";
  const place = bound || pickedPlace || places.find((l) => l.isDefault)?.id || "";

  // What each material costs and how much is here, at the chosen location
  const here = (id: string) => materials.data?.find((m) => m.id === id)?.levels.find((l) => l.locationId === place);
  const matById = new Map((materials.data ?? []).map((m) => [m.id, m]));
  const prodById = new Map(products.map((p) => [p.id, p]));

  const materialCost = inputs.reduce((s, r) => s + Number(r.qty || 0) * Number(here(r.id)?.avgCost ?? 0), 0);
  const total = materialCost + Number(other || 0);
  const weights = outputs.map((r) => Number(r.qty || 0) * (prodById.get(r.id)?.packWeightGrams ?? 0));
  const sumW = weights.reduce((a, b) => a + b, 0);
  const lacking = outputs.map((r) => prodById.get(r.id)).filter((p) => p && !p.packWeightGrams);
  const short = inputs.find((r) => Number(r.qty) > Number(here(r.id)?.qty ?? 0));
  const valid = !!place && inputs.length > 0 && outputs.length > 0 && inputs.every((r) => Number(r.qty) > 0) && outputs.every((r) => Number(r.qty) >= 1) && lacking.length === 0 && !short;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError("");
    try {
      const b = await productionApi.makeBatch({
        clientId, locationId: place, otherCosts: Number(other || 0), note: note.trim() || undefined,
        inputs: inputs.map((r) => ({ materialId: r.id, qty: Number(r.qty) })),
        outputs: outputs.map((r) => ({ productId: r.id, packs: Number(r.qty) })),
      });
      toast.success(`${b.number} recorded`);
      router.push(`/dashboard/production/${b.id}`);
    } catch (err) {
      setError(getApiError(err));
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Link href="/dashboard/production" className="inline-flex min-h-11 items-center gap-1 text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Production
      </Link>
      <PageHeader title="New batch" description="Materials are used up and the packs are added to stock as soon as you save." />
      <form onSubmit={submit} className="space-y-5">
        {error && <Alert tone="danger">{error}</Alert>}
        {places.length > 1 && (
          <Card className="p-5">
            <Field label="Made at">
              <Select value={place} onChange={(e) => { setPlace(e.target.value); setInputs([]); }} disabled={!!bound}>
                {places.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </Select>
            </Field>
          </Card>
        )}

        <Card className="space-y-4 p-5">
          <h2 className="font-display text-lg font-bold">Materials used</h2>
          {inputs.map((r) => {
            const m = matById.get(r.id);
            const lv = here(r.id);
            return (
              <div key={r.id} className="rounded-md border border-border p-3">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{m?.name}</p>
                    <p className="text-sm text-muted-foreground">Here: {Number(lv?.qty ?? 0).toLocaleString()} {m?.unit} at {formatNaira(lv?.avgCost ?? 0)} each</p>
                  </div>
                  <IconButton aria-label={`Remove ${m?.name}`} onClick={() => setInputs((rs) => rs.filter((x) => x.id !== r.id))}><X /></IconButton>
                </div>
                <Field label={`How many ${m?.unit}`} hideLabel>
                  <Input type="number" inputMode="decimal" min={0.001} step="any" value={r.qty} onChange={(e) => setInputs((rs) => rs.map((x) => (x.id === r.id ? { ...x, qty: e.target.value } : x)))} required />
                </Field>
                {Number(r.qty) > Number(lv?.qty ?? 0) && <p className="mt-1 text-sm text-danger-soft-foreground" role="alert">Only {Number(lv?.qty ?? 0).toLocaleString()} {m?.unit} here.</p>}
              </div>
            );
          })}
          <Field label={inputs.length ? "Add another material" : "Add a material"}>
            <Select value="" onChange={(e) => e.target.value && setInputs((rs) => [...rs, { id: e.target.value, qty: "" }])}>
              <option value="">Choose a material</option>
              {materials.data?.filter((m) => m.isActive && !inputs.some((r) => r.id === m.id)).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </Select>
          </Field>
          <Field label="Labour, power and other costs (optional)"><MoneyInput value={other} onChange={(e) => setOther(e.target.value)} /></Field>
        </Card>

        <Card className="space-y-4 p-5">
          <h2 className="font-display text-lg font-bold">What was made</h2>
          {outputs.map((r, i) => {
            const p = prodById.get(r.id);
            const share = sumW > 0 ? (total * weights[i]) / sumW : 0;
            const each = Number(r.qty) > 0 ? share / Number(r.qty) : 0;
            return (
              <div key={r.id} className="rounded-md border border-border p-3">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{p?.name}</p>
                    <p className="text-sm text-muted-foreground">{p?.packWeightGrams ? `${p.packWeightGrams} g a pack` : "No pack weight set. Add it on the product first."}</p>
                  </div>
                  <IconButton aria-label={`Remove ${p?.name}`} onClick={() => setOutputs((rs) => rs.filter((x) => x.id !== r.id))}><X /></IconButton>
                </div>
                <Field label="Packs made" hideLabel>
                  <Input type="number" inputMode="numeric" min={1} step={1} value={r.qty} onChange={(e) => setOutputs((rs) => rs.map((x) => (x.id === r.id ? { ...x, qty: e.target.value } : x)))} required />
                </Field>
                {Number(r.qty) > 0 && each > 0 && <p className="mt-1 text-sm text-muted-foreground">About {formatNaira(Math.round(each * 100) / 100)} a pack</p>}
              </div>
            );
          })}
          <Field label={outputs.length ? "Add another size" : "Add a size"}>
            <Select value="" onChange={(e) => e.target.value && setOutputs((rs) => [...rs, { id: e.target.value, qty: "" }])}>
              <option value="">Choose a product</option>
              {products.filter((p) => !outputs.some((r) => r.id === p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </Field>
          <Field label="Note (optional)"><Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} /></Field>
        </Card>

        <Card className="p-5">
          <p className="text-muted-foreground">Cost of this batch</p>
          <p className="font-display text-2xl font-bold tabular-nums">{formatNaira(Math.round(total * 100) / 100)}</p>
          <p className="text-sm text-muted-foreground">Shared across the sizes by weight. The final figures are worked out when you save.</p>
        </Card>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" asChild><Link href="/dashboard/production">Cancel</Link></Button>
          <Button type="submit" loading={busy} disabled={!valid}><Factory /> Save batch</Button>
        </div>
      </form>
    </div>
  );
}
