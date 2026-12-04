"use client";

import { useEffect, useState } from "react";
import { Check, Pencil, Plus, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { businessApi, locationsApi } from "@/lib/api";
import { BUSINESS_QUERY_KEY, useBusiness } from "@/hooks/useBusiness";
import { getApiError } from "@/lib/utils";
import type { BusinessMode, Location } from "@/types";
import { Alert, Badge, Button, Card, Field, IconButton, Input, SegmentedControl, useToast } from "@/components/ui";

/** Owner picks how this business is run. Distribution adds cartons and locations. */
export function BusinessTypeCard() {
  const { business, isLoading } = useBusiness();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const change = async (mode: BusinessMode) => {
    if (mode === business?.mode) return;
    setBusy(true);
    try {
      await businessApi.setMode(mode);
      await queryClient.invalidateQueries({ queryKey: BUSINESS_QUERY_KEY });
      toast.success(mode === "DISTRIBUTION" ? "Switched to distribution" : "Switched to retail shop");
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-5">
      <h2 className="font-display text-lg font-bold">Type of business</h2>
      <p className="mb-3 text-muted-foreground">
        Distribution adds cartons and packs to products and lets you keep stock in more than one place. Your products and
        sales are not changed either way.
      </p>
      <div className={busy || isLoading ? "pointer-events-none opacity-60" : undefined}>
        <SegmentedControl<BusinessMode>
          label="Type of business"
          value={business?.mode ?? "RETAIL"}
          onChange={change}
          options={[
            { value: "RETAIL", label: "Retail shop" },
            { value: "DISTRIBUTION", label: "Distribution" },
          ]}
        />
      </div>
    </Card>
  );
}

/** Places stock is kept. Only shown for distribution businesses. */
export function LocationsCard() {
  const { isDistribution } = useBusiness();
  const toast = useToast();
  const [locations, setLocations] = useState<Location[] | null>(null);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);

  const load = () =>
    locationsApi
      .getAll()
      .then(setLocations)
      .catch((err) => setError(getApiError(err)));

  useEffect(() => {
    if (isDistribution) load();
  }, [isDistribution]);

  if (!isDistribution) return null;

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(ok);
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-5">
      <h2 className="font-display text-lg font-bold">Locations</h2>
      <p className="mb-3 text-muted-foreground">Warehouses, shops or branches where you keep stock.</p>
      {error && <Alert tone="danger">{error}</Alert>}

      <ul className="divide-y divide-border">
        {(locations ?? []).map((l) => (
          <li key={l.id} className="flex items-center justify-between gap-3 py-2">
            {editing?.id === l.id ? (
              <form
                className="flex flex-1 items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(() => locationsApi.update(l.id, { name: editing.name }), "Location renamed").then(() => setEditing(null));
                }}
              >
                <Input aria-label="Location name" value={editing.name} onChange={(e) => setEditing({ id: l.id, name: e.target.value })} minLength={2} maxLength={50} required data-autofocus />
                <IconButton aria-label="Save name" type="submit"><Check /></IconButton>
                <IconButton aria-label="Cancel" onClick={() => setEditing(null)}><X /></IconButton>
              </form>
            ) : (
              <>
                <span className={l.isActive ? "font-semibold" : "text-muted-foreground line-through"}>
                  {l.name} {l.isDefault && <Badge tone="info">Main</Badge>}
                </span>
                <span className="flex items-center gap-1">
                  <IconButton aria-label={`Rename ${l.name}`} onClick={() => setEditing({ id: l.id, name: l.name })}><Pencil /></IconButton>
                  {!l.isDefault && l.isActive && (
                    <Button variant="soft" size="sm" disabled={busy} onClick={() => run(() => locationsApi.update(l.id, { isDefault: true }), `${l.name} is now the main location`)}>
                      Make main
                    </Button>
                  )}
                  {!l.isDefault && (
                    <Button variant="secondary" size="sm" disabled={busy} onClick={() => run(() => locationsApi.update(l.id, { isActive: !l.isActive }), l.isActive ? "Location turned off" : "Location turned on")}>
                      {l.isActive ? "Turn off" : "Turn on"}
                    </Button>
                  )}
                </span>
              </>
            )}
          </li>
        ))}
      </ul>

      <form
        className="mt-4 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => locationsApi.create(name.trim()), "Location added").then(() => setName(""));
        }}
      >
        <div className="flex-1">
          <Field label="Add a location">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ibadan warehouse" minLength={2} maxLength={50} required />
          </Field>
        </div>
        <Button type="submit" loading={busy}>
          <Plus /> Add
        </Button>
      </form>
    </Card>
  );
}
