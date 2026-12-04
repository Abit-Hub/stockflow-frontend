"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Send, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { locationsApi, productsApi, transferApi } from "@/lib/api";
import { formatStock } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import { PackQuantity } from "@/components/products/PackQuantity";
import type { Location, Product } from "@/types";
import { Alert, Button, Card, Field, IconButton, Input, PageHeader, Select, useToast } from "@/components/ui";

interface Row { productId: string; packs: string }

export default function NewTransferPage() {
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [pickedFrom, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [adding, setAdding] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const clientId = useMemo(() => crypto.randomUUID(), []); // one per form, so a retry never sends twice

  useEffect(() => {
    productsApi.getAll({ isActive: true, limit: 100 }).then((r) => setProducts(r.data.products)).catch((e) => setError(getApiError(e)));
    locationsApi.getAll().then((l) => setLocations(l.filter((x) => x.isActive))).catch(() => undefined);
  }, []);

  // Someone tied to a location can only send from it
  const fixedFrom = user?.role !== "OWNER" ? user?.locationId ?? "" : "";
  const from = fixedFrom || pickedFrom || (locations.find((l) => l.isDefault)?.id ?? locations[0]?.id ?? "");

  const byId = new Map(products.map((p) => [p.id, p]));
  const here = (p: Product) => p.stockByLocation?.find((s) => s.locationId === from)?.packs ?? 0;
  const available = products.filter((p) => !rows.some((r) => r.productId === p.id) && here(p) > 0);
  const tooMany = rows.find((r) => Number(r.packs) > here(byId.get(r.productId)!));
  const valid = !!from && !!to && from !== to && rows.length > 0 && rows.every((r) => Number(r.packs) > 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || tooMany) return;
    setBusy(true);
    setError("");
    try {
      const t = await transferApi.send({
        clientId, fromLocationId: from, toLocationId: to, note: note.trim() || undefined,
        lines: rows.map((r) => ({ productId: r.productId, packs: Number(r.packs) })),
      });
      toast.success(`${t.number} sent`);
      router.push(`/dashboard/transfers/${t.id}`);
    } catch (err) {
      setError(getApiError(err));
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Link href="/dashboard/transfers" className="inline-flex min-h-11 items-center gap-1 text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Transfers
      </Link>
      <PageHeader title="New transfer" description="The packs leave the sending location now and count as in transit until received." />
      <form onSubmit={submit} className="space-y-5">
        {error && <Alert tone="danger">{error}</Alert>}
        <Card className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="From" required>
            <Select value={from} onChange={(e) => { setFrom(e.target.value); setRows([]); }} disabled={!!fixedFrom}>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </Select>
          </Field>
          <Field label="To" required>
            <Select value={to} onChange={(e) => setTo(e.target.value)}>
              <option value="">Choose a location</option>
              {locations.filter((l) => l.id !== from).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Note">
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Truck, driver, waybill number" maxLength={300} />
            </Field>
          </div>
        </Card>

        <Card className="space-y-4 p-5">
          <h2 className="font-display text-lg font-bold">What is going</h2>
          {rows.map((r) => {
            const p = byId.get(r.productId);
            if (!p) return null;
            const over = Number(r.packs) > here(p);
            return (
              <div key={r.productId} className="rounded-md border border-border p-3">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{p.name}</p>
                    <p className="text-sm text-muted-foreground">Available here: {formatStock(here(p), p.packsPerCarton)}</p>
                  </div>
                  <IconButton aria-label={`Remove ${p.name}`} onClick={() => setRows((rs) => rs.filter((x) => x.productId !== r.productId))}><X /></IconButton>
                </div>
                <PackQuantity value={r.packs} onChange={(v) => setRows((rs) => rs.map((x) => (x.productId === r.productId ? { ...x, packs: v } : x)))} packsPerCarton={p.packsPerCarton} min={1} required />
                {over && <p className="mt-1 text-sm text-danger-soft-foreground" role="alert">Only {formatStock(here(p), p.packsPerCarton)} here.</p>}
              </div>
            );
          })}
          <Field label={rows.length ? "Add another size" : "Add a size"}>
            <Select value={adding} onChange={(e) => { if (e.target.value) setRows((rs) => [...rs, { productId: e.target.value, packs: "" }]); setAdding(""); }}>
              <option value="">Choose a product</option>
              {available.map((p) => <option key={p.id} value={p.id}>{p.name} ({formatStock(here(p), p.packsPerCarton)} here)</option>)}
            </Select>
          </Field>
        </Card>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" asChild><Link href="/dashboard/transfers">Cancel</Link></Button>
          <Button type="submit" loading={busy} disabled={!valid || !!tooMany}><Send /> Send transfer</Button>
        </div>
      </form>
    </div>
  );
}
