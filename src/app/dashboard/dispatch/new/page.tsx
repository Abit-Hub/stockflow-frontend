"use client";

import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, X } from "lucide-react";
import { dispatchApi, locationsApi, productsApi } from "@/lib/api";
import { formatStock } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import { PackQuantity } from "@/components/products/PackQuantity";
import type { Location, Product } from "@/types";
import { Alert, Button, Card, Field, IconButton, Input, PageHeader, Select, useToast } from "@/components/ui";

interface Row {
  productId: string;
  packs: string;
}

export default function NewLoadOutPage() {
  const router = useRouter();
  const toast = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const today = format(new Date(), "yyyy-MM-dd");
  const [date, setDate] = useState(today);
  // For a past day the warehouse count usually was not tracked, so by default it is left alone
  const [leaveStock, setLeaveStock] = useState(true);
  const [rep, setRep] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [area, setArea] = useState("");
  const [locationId, setLocationId] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [adding, setAdding] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // One id per form, so pressing the button twice or retrying never loads out twice
  const clientId = useMemo(() => crypto.randomUUID(), []);

  useEffect(() => {
    productsApi.getAll({ isActive: true, limit: 100 }).then((r) => setProducts(r.data.products)).catch((e) => setError(getApiError(e)));
    locationsApi.getAll().then((l) => setLocations(l.filter((x) => x.isActive))).catch(() => undefined);
  }, []);

  const byId = new Map(products.map((p) => [p.id, p]));
  const available = products.filter((p) => !rows.some((r) => r.productId === p.id));
  const valid = rep.trim().length >= 2 && rows.length > 0 && rows.every((r) => Number(r.packs) > 0);
  const past = date < today;
  const untracked = past && leaveStock;
  const tooMany = untracked ? undefined : rows.find((r) => Number(r.packs) > (byId.get(r.productId)?.quantity ?? 0));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || tooMany) return;
    setBusy(true);
    setError("");
    try {
      const d = await dispatchApi.create({
        clientId,
        date,
        stockUntracked: untracked || undefined,
        repName: rep.trim(),
        vehicle: vehicle.trim() || undefined,
        area: area.trim() || undefined,
        fromLocationId: locationId || undefined,
        lines: rows.map((r) => ({ productId: r.productId, loadedPacks: Number(r.packs) })),
      });
      if (d.queued) {
        toast.success("No signal: take-out saved on this phone and will be sent when you are online");
        router.push("/dashboard/dispatch");
        return;
      }
      toast.success(`${d.dispatch.number} loaded out`);
      router.push(`/dashboard/dispatch/${d.dispatch.id}`);
    } catch (err) {
      setError(getApiError(err));
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Link href="/dashboard/dispatch" className="inline-flex min-h-11 items-center gap-1 text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Day sheet
      </Link>
      <PageHeader title="New take-out" description={!past ? "Stock leaves the warehouse as soon as you save." : untracked ? `Recording ${date}. The warehouse count is not changed.` : `Recording ${date}. Stock leaves the warehouse now.`} />

      <form onSubmit={submit} className="space-y-5">
        {error && <Alert tone="danger">{error}</Alert>}

        <Card className="space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date" hint="Change it to record a past day">
              <Input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value || today)} required />
            </Field>
            {past && (
              <label className="flex min-h-11 items-start gap-3 rounded-md bg-surface-2 p-3 sm:col-span-2">
                <input type="checkbox" className="mt-1 size-5" checked={leaveStock} onChange={(e) => setLeaveStock(e.target.checked)} />
                <span>
                  <span className="block font-semibold">Do not change the warehouse count</span>
                  <span className="block text-sm text-muted-foreground">Use this when stock for that day was never counted. The sales still count on that day. Untick it only if the warehouse count already includes that day.</span>
                </span>
              </label>
            )}
            <Field label="Rep or driver" required>
              <Input value={rep} onChange={(e) => setRep(e.target.value)} placeholder="Emeka" required minLength={2} maxLength={60} data-autofocus />
            </Field>
            <Field label="Vehicle">
              <Input value={vehicle} onChange={(e) => setVehicle(e.target.value)} placeholder="Hilux, plate number" maxLength={40} />
            </Field>
            <Field label="Area or route">
              <Input value={area} onChange={(e) => setArea(e.target.value)} placeholder="Warri, Sapele road" maxLength={60} />
            </Field>
            {locations.length > 1 && (
              <Field label="Load from">
                <Select value={locationId} onChange={(e) => setLocationId(e.target.value)}>
                  <option value="">Main location</option>
                  {locations.filter((l) => !l.isDefault).map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </Select>
              </Field>
            )}
          </div>
        </Card>

        <Card className="space-y-4 p-5">
          <h2 className="font-display text-lg font-bold">What is going out</h2>
          {rows.map((r) => {
            const p = byId.get(r.productId);
            if (!p) return null;
            const over = !untracked && Number(r.packs) > p.quantity;
            return (
              <div key={r.productId} className="rounded-md border border-border p-3">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{p.name}</p>
                    {!untracked && <p className="text-sm text-muted-foreground">In warehouse: {formatStock(p.quantity, p.packsPerCarton)}</p>}
                  </div>
                  <IconButton aria-label={`Remove ${p.name}`} onClick={() => setRows((rs) => rs.filter((x) => x.productId !== r.productId))}>
                    <X />
                  </IconButton>
                </div>
                <PackQuantity
                  value={r.packs}
                  onChange={(v) => setRows((rs) => rs.map((x) => (x.productId === r.productId ? { ...x, packs: v } : x)))}
                  packsPerCarton={p.packsPerCarton}
                  min={1}
                  required
                />
                {over && <p className="mt-1 text-sm text-danger-soft-foreground" role="alert">The warehouse only has {formatStock(p.quantity, p.packsPerCarton)}.</p>}
              </div>
            );
          })}
          <Field label={rows.length ? "Add another size" : "Add a size"}>
            <Select
              value={adding}
              onChange={(e) => {
                const id = e.target.value;
                if (id) setRows((rs) => [...rs, { productId: id, packs: "" }]);
                setAdding("");
              }}
            >
              <option value="">Choose a product</option>
              {available.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatStock(p.quantity, p.packsPerCarton)} in warehouse)
                </option>
              ))}
            </Select>
          </Field>
        </Card>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" asChild>
            <Link href="/dashboard/dispatch">Cancel</Link>
          </Button>
          <Button type="submit" loading={busy} disabled={!valid || !!tooMany}>
            <Plus /> Load out
          </Button>
        </div>
      </form>
    </div>
  );
}
