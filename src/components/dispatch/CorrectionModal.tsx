"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { dispatchApi } from "@/lib/api";
import { getApiError } from "@/lib/utils";
import { PackQuantity } from "@/components/products/PackQuantity";
import type { Dispatch } from "@/types";
import { Alert, Button, Field, Modal, MoneyInput, Textarea, useToast } from "@/components/ui";

/** Owner: applies at once. Manager: sends it to the owner. Same form either way. */
export function CorrectionModal({ dispatch, isOwner, open, onClose }: { dispatch: Dispatch; isOwner: boolean; open: boolean; onClose: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(() =>
    Object.fromEntries(dispatch.lines.map((l) => [l.productId, { loaded: String(l.loadedPacks), returned: String(l.returnedPacks) }])),
  );
  const [cash, setCash] = useState(String(Number(dispatch.cashCollected ?? 0)));
  const [transfer, setTransfer] = useState(String(Number(dispatch.transferCollected ?? 0)));
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const changed = dispatch.lines.filter((l) => {
    const d = draft[l.productId];
    return Number(d.loaded) !== l.loadedPacks || Number(d.returned) !== l.returnedPacks;
  });
  const cashChanged = Number(cash) !== Number(dispatch.cashCollected ?? 0);
  const transferChanged = Number(transfer) !== Number(dispatch.transferCollected ?? 0);
  const bad = dispatch.lines.some((l) => Number(draft[l.productId].returned) > Number(draft[l.productId].loaded));
  const nothing = changed.length === 0 && !cashChanged && !transferChanged;

  const submit = async () => {
    setSaving(true);
    setError("");
    try {
      const result = await dispatchApi.correct(dispatch.id, {
        lines: changed.length ? changed.map((l) => ({ productId: l.productId, loadedPacks: Number(draft[l.productId].loaded), returnedPacks: Number(draft[l.productId].returned) })) : undefined,
        cashCollected: cashChanged ? Number(cash) : undefined,
        transferCollected: transferChanged ? Number(transfer) : undefined,
        reason: reason.trim(),
      });
      toast.success(result.applied ? "Correction applied" : "Sent to the owner for approval");
      queryClient.invalidateQueries({ queryKey: ["dispatch"] });
      queryClient.invalidateQueries({ queryKey: ["dispatch-day"] });
      queryClient.invalidateQueries({ queryKey: ["history"] });
      queryClient.invalidateQueries({ queryKey: ["pending-count"] });
      queryClient.invalidateQueries({ queryKey: ["requests"] });
      onClose();
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={isOwner ? "Correct this dispatch" : "Request a correction"}
      description={isOwner ? "Applies at once and is recorded with your reason." : "The owner will see your request and decide. Nothing changes until they approve."}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={saving} disabled={nothing || bad || reason.trim().length < 3}>
            {isOwner ? "Apply correction" : "Send to owner"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {error && <Alert tone="danger">{error}</Alert>}
        {dispatch.lines.map((l) => (
          <fieldset key={l.id} className="space-y-3 rounded-md border border-border p-3">
            <legend className="px-1 font-semibold">{l.product.name}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Loaded">
                <PackQuantity value={draft[l.productId].loaded} packsPerCarton={l.product.packsPerCarton} onChange={(v) => setDraft((s) => ({ ...s, [l.productId]: { ...s[l.productId], loaded: v } }))} />
              </Field>
              <Field label="Returned" error={Number(draft[l.productId].returned) > Number(draft[l.productId].loaded) ? "More than was loaded" : undefined}>
                <PackQuantity value={draft[l.productId].returned} packsPerCarton={l.product.packsPerCarton} onChange={(v) => setDraft((s) => ({ ...s, [l.productId]: { ...s[l.productId], returned: v } }))} />
              </Field>
            </div>
          </fieldset>
        ))}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Cash collected"><MoneyInput value={cash} onChange={(e) => setCash(e.target.value)} /></Field>
          <Field label="Transfers received"><MoneyInput value={transfer} onChange={(e) => setTransfer(e.target.value)} /></Field>
        </div>
        <Field label="Reason" required hint="Everyone with access can read this later.">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
        </Field>
      </div>
    </Modal>
  );
}
