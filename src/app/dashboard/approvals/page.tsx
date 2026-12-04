"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { reviewApi } from "@/lib/api";
import { categoryLabel } from "@/lib/api/expense.api";
import { useAuth } from "@/hooks/useAuth";
import { formatDate, formatDateTime } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import type { EditRequest } from "@/types";
import { Alert, Badge, Button, Card, EmptyState, Field, Modal, PageHeader, Skeleton, Textarea, useToast } from "@/components/ui";

const TONE = { PENDING: "warning", APPROVED: "success", REJECTED: "danger" } as const;

function changeText(r: EditRequest, names: Record<string, string>) {
  const out: string[] = [];
  if (r.kind === "PAYMENT_VOID") return [`Void the ${r.baseSnapshot.repName.toLowerCase()} payment from ${r.baseSnapshot.number} (₦${Number(r.baseSnapshot.amount).toLocaleString()}). The debt comes back.`];
  if (r.kind === "EXPENSE_CHANGE") {
    if (r.payload.void) return [`Void the expense “${r.baseSnapshot.number}” (₦${Number(r.baseSnapshot.amount).toLocaleString()})`];
    if (r.payload.item !== undefined) out.push(`Item: ${r.baseSnapshot.number} → ${r.payload.item}`);
    if (r.payload.amount !== undefined) out.push(`Amount: ₦${Number(r.baseSnapshot.amount).toLocaleString()} → ₦${r.payload.amount.toLocaleString()}`);
    if (r.payload.category !== undefined) out.push(`Category: ${categoryLabel(r.baseSnapshot.repName)} → ${categoryLabel(r.payload.category)}`);
    if (r.payload.note !== undefined) out.push(`Note: ${r.payload.note ?? "removed"}`);
    return out;
  }
  for (const l of r.payload.lines ?? []) {
    const n = names[l.productId] ?? "A size";
    if (l.loadedPacks !== undefined) out.push(`${n}: loaded ${l.loadedPacks} packs`);
    if (l.returnedPacks !== undefined) out.push(`${n}: returned ${l.returnedPacks} packs`);
  }
  for (const cr of r.payload.credits ?? []) out.push(`On credit: ₦${cr.amount.toLocaleString()}`);
  if ((r.payload.credits ?? []).length === 0 && r.payload.credits !== undefined) out.push("No credit on this dispatch");
  if (r.payload.cashCollected !== undefined) out.push(`Cash collected: ₦${r.payload.cashCollected.toLocaleString()}`);
  if (r.payload.transferCollected !== undefined) out.push(`Transfers received: ₦${r.payload.transferCollected.toLocaleString()}`);
  return out;
}

export default function ApprovalsPage() {
  const { user } = useAuth();
  const isOwner = user?.role === "OWNER";
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["requests"], queryFn: () => reviewApi.requests() });
  const [rejecting, setRejecting] = useState<EditRequest | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["requests"] });
    queryClient.invalidateQueries({ queryKey: ["pending-count"] });
    queryClient.invalidateQueries({ queryKey: ["dispatch"] });
    queryClient.invalidateQueries({ queryKey: ["history"] });
  };

  const decide = async (r: EditRequest, kind: "approve" | "reject") => {
    setBusy(r.id);
    setActionError("");
    try {
      if (kind === "approve") await reviewApi.approve(r.id);
      else await reviewApi.reject(r.id, note.trim());
      toast.success(kind === "approve" ? "Approved and applied" : "Rejected");
      setRejecting(null);
      setNote("");
      refresh();
    } catch (err) {
      setActionError(getApiError(err));
      setRejecting(null);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Approvals" description={isOwner ? "Corrections the manager has asked for." : "Corrections you have asked the owner for."} />
      {actionError && <Alert tone="danger">{actionError}</Alert>}
      {error && <Alert tone="danger" title="Could not load requests" onRetry={() => refetch()}>{getApiError(error)}</Alert>}
      {isLoading && <Skeleton className="h-40 rounded-lg" />}
      {data && data.requests.length === 0 && <EmptyState title="Nothing here" hint="Requests for corrections to closed days will show up here." />}
      <ul className="space-y-3">
        {data?.requests.map((r) => (
          <li key={r.id}>
            <Card className="space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  {r.kind === "PAYMENT_VOID" ? (
                    <Link href={`/dashboard/customers`} className="font-semibold underline-offset-4 hover:underline">Payment · {r.baseSnapshot.number}</Link>
                  ) : r.kind === "EXPENSE_CHANGE" ? (
                    <p className="font-semibold">Expense · {r.baseSnapshot.number}</p>
                  ) : (
                    <Link href={`/dashboard/dispatch/${r.entityId}`} className="font-semibold underline-offset-4 hover:underline">
                      {r.baseSnapshot.repName} · {r.baseSnapshot.number}
                    </Link>
                  )}
                  <p className="text-sm text-muted-foreground">{formatDate(r.baseSnapshot.date)} · asked by {r.requestedBy.name}, {formatDateTime(r.requestedAt)}</p>
                </div>
                <Badge tone={TONE[r.status]}>{r.status === "PENDING" ? "Waiting" : r.status === "APPROVED" ? "Approved" : "Rejected"}</Badge>
              </div>
              <ul className="space-y-0.5 text-sm">
                {changeText(r, data.products).map((t, i) => <li key={i}>{t}</li>)}
              </ul>
              <p className="text-sm"><strong>Reason:</strong> {r.reason}</p>
              {r.decidedBy && (
                <p className="text-sm text-muted-foreground">
                  {r.status === "APPROVED" ? "Approved" : "Rejected"} by {r.decidedBy.name}{r.decidedAt && `, ${formatDateTime(r.decidedAt)}`}{r.decisionNote && `: ${r.decisionNote}`}
                </p>
              )}
              {isOwner && r.status === "PENDING" && (
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <Button variant="secondary" onClick={() => setRejecting(r)} disabled={busy === r.id}>Reject</Button>
                  <Button onClick={() => decide(r, "approve")} loading={busy === r.id}>Approve and apply</Button>
                </div>
              )}
            </Card>
          </li>
        ))}
      </ul>

      <Modal
        open={!!rejecting}
        onOpenChange={(o) => !o && setRejecting(null)}
        title="Reject this request?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejecting(null)}>Cancel</Button>
            <Button onClick={() => rejecting && decide(rejecting, "reject")} loading={!!busy} disabled={note.trim().length < 3}>Reject</Button>
          </>
        }
      >
        <Field label="Why?" required>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
        </Field>
      </Modal>
    </div>
  );
}
