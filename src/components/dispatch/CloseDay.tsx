"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Lock, Unlock } from "lucide-react";
import { dispatchApi } from "@/lib/api";
import { formatDate, formatDateTime, formatNaira } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import type { DaySheet } from "@/types";
import { Alert, Button, ConfirmDialog, Field, Modal, Textarea, useToast } from "@/components/ui";

export function CloseDay({ day, isOwner }: { day: DaySheet; isOwner: boolean }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const [reopen, setReopen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const done = async (fn: () => Promise<void>, message: string) => {
    setBusy(true);
    setError("");
    try {
      await fn();
      toast.success(message);
      await queryClient.invalidateQueries({ queryKey: ["dispatch-day"] });
      setConfirm(false);
      setReopen(false);
      setReason("");
    } catch (err) {
      setError(getApiError(err));
      setConfirm(false);
    } finally {
      setBusy(false);
    }
  };

  if (day.closed) {
    return (
      <Alert tone="info" title={`${formatDate(day.date)} is closed`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>
            <Lock className="mr-1 inline size-4" aria-hidden />
            Closed by {day.closed.closedBy.name} on {formatDateTime(day.closed.closedAt)}. Numbers on this day can no longer be changed{isOwner ? "" : "; ask the owner for a correction"}.
          </span>
          {isOwner && (
            <Button variant="secondary" onClick={() => setReopen(true)}>
              <Unlock /> Reopen
            </Button>
          )}
        </div>
        <Modal
          open={reopen}
          onOpenChange={setReopen}
          title="Reopen this day?"
          description="Anyone can change the day's numbers again until it is closed. Your reason is recorded."
          size="sm"
          footer={
            <>
              <Button variant="secondary" onClick={() => setReopen(false)}>Cancel</Button>
              <Button onClick={() => done(() => dispatchApi.reopen(day.date, reason.trim()), "Day reopened")} loading={busy} disabled={reason.trim().length < 3}>Reopen</Button>
            </>
          }
        >
          {error && <Alert tone="danger">{error}</Alert>}
          <Field label="Reason" required>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
          </Field>
        </Modal>
      </Alert>
    );
  }

  const noDispatches = day.dispatches.length === 0;
  return (
    <div className="space-y-3">
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4">
        <p className="text-muted-foreground">
          {day.totals.openDispatches > 0
            ? `Reconcile the ${day.totals.openDispatches} dispatch${day.totals.openDispatches > 1 ? "es" : ""} still out before closing.`
            : noDispatches
              ? "Nothing to close on this day."
              : "Everything is reconciled. Close the day to lock these numbers."}
        </p>
        <Button onClick={() => setConfirm(true)} disabled={day.totals.openDispatches > 0 || noDispatches}>
          <Lock /> Close day
        </Button>
      </div>
      <ConfirmDialog
        open={confirm}
        tone="primary"
        title={`Close ${formatDate(day.date)}?`}
        message={`Sold ${formatNaira(day.totals.expected)}, collected ${formatNaira(day.totals.cashCollected + day.totals.transferCollected)}, expenses ${formatNaira(day.expenses.total)}, net ${formatNaira(day.net)}. After closing, changes need the owner's approval.`}
        confirmLabel="Close day"
        loading={busy}
        onConfirm={() => done(() => dispatchApi.close(day.date), "Day closed")}
        onCancel={() => setConfirm(false)}
      />
    </div>
  );
}
