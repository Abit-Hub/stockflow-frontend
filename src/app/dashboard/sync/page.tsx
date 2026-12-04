"use client";

import { useState } from "react";
import { Alert, Button, Card, ConfirmDialog, EmptyState, PageHeader, useToast } from "@/components/ui";
import { useOnline, useOutbox, useSyncState } from "@/lib/offline/hooks";
import { removeItem, updateItem, type OutboxItem } from "@/lib/offline/outbox";
import { syncNow } from "@/lib/offline/sync";
import { formatDateTime } from "@/lib/format";

function Row({ item, children }: { item: OutboxItem; children?: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="font-semibold">
          {item.label}
          {item.provisionalNumber && <span className="ml-2 text-muted-foreground">({item.provisionalNumber})</span>}
        </p>
        <p className="text-sm text-muted-foreground">{formatDateTime(new Date(item.createdAt).toISOString())}</p>
        {item.error && <p className="mt-1 text-sm text-danger-soft-foreground">{item.error}</p>}
        {item.status === "synced" && item.result?.invoiceNumber && item.provisionalNumber && (
          <p className="text-sm text-muted-foreground">
            {item.provisionalNumber} is now {item.result.invoiceNumber}
          </p>
        )}
        {item.result?.repriced && <p className="text-sm text-warning-soft-foreground">A price had changed, so it was recorded at the current price.</p>}
      </div>
      {children}
    </li>
  );
}

export default function SyncPage() {
  const toast = useToast();
  const online = useOnline();
  const state = useSyncState();
  const { waiting, attention, synced } = useOutbox();
  const [discard, setDiscard] = useState<OutboxItem | null>(null);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Sync"
        description="Work done with no signal is kept on this phone and sent when you are online."
        actions={
          <Button onClick={() => void syncNow({ manual: true })} disabled={!online || state === "syncing" || waiting.length + attention.length === 0}>
            {state === "syncing" ? "Sending…" : "Send now"}
          </Button>
        }
      />
      {!online && <Alert tone="warning">No signal. Everything below is safe on this phone.</Alert>}
      {state === "signed-out" && <Alert tone="warning">Your sign-in expired. Sign in again to send the work below. Nothing is lost.</Alert>}

      {attention.length > 0 && (
        <Card className="p-5">
          <h2 className="font-display text-lg font-bold">Needs attention</h2>
          <p className="text-muted-foreground">The server could not accept these. They stay here until you decide.</p>
          <ul className="divide-y divide-border">
            {attention.map((i) => (
              <Row key={i.id} item={i}>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      await updateItem(i.id, { status: "pending", nextAt: 0, error: undefined });
                      void syncNow({ manual: true });
                    }}
                  >
                    Try again
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => setDiscard(i)}>
                    Discard
                  </Button>
                </div>
              </Row>
            ))}
          </ul>
        </Card>
      )}

      <Card className="p-5">
        <h2 className="font-display text-lg font-bold">Waiting to send</h2>
        {waiting.length === 0 ? (
          <EmptyState title="Nothing waiting" hint="Everything is sent." />
        ) : (
          <ul className="divide-y divide-border">
            {waiting.map((i) => (
              <Row key={i.id} item={i} />
            ))}
          </ul>
        )}
      </Card>

      {synced.length > 0 && (
        <Card className="p-5">
          <h2 className="font-display text-lg font-bold">Sent recently</h2>
          <ul className="divide-y divide-border">
            {synced.slice().reverse().map((i) => (
              <Row key={i.id} item={i} />
            ))}
          </ul>
        </Card>
      )}

      <ConfirmDialog
        open={!!discard}
        title="Discard this?"
        message={discard ? `"${discard.label}" will be deleted from this phone and never sent. This cannot be undone.` : ""}
        confirmLabel="Discard"
        onCancel={() => setDiscard(null)}
        onConfirm={async () => {
          if (discard) await removeItem(discard.id);
          setDiscard(null);
          toast.success("Discarded");
        }}
      />
    </div>
  );
}
