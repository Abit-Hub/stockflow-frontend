"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { customerApi } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { formatDate, formatNaira, PAYMENT_LABELS } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import { CustomerForm } from "@/components/customers/CustomerForm";
import { PaymentDialog } from "@/components/customers/PaymentDialog";
import { OpeningBalanceDialog } from "@/components/customers/OpeningBalanceDialog";
import { RemindButton } from "@/components/customers/RemindButton";
import type { StatementEntry } from "@/types";
import { Alert, Badge, Button, Card, Field, Modal, PageHeader, Skeleton, StatCard, Textarea, useToast } from "@/components/ui";

export default function CustomerPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const isOwner = user?.role === "OWNER";
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["statement", id], queryFn: () => customerApi.statement(id) });
  const [paying, setPaying] = useState(false);
  const [opening, setOpening] = useState(false);
  const [editing, setEditing] = useState(false);
  const [voiding, setVoiding] = useState<StatementEntry | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  if (isLoading) return <Skeleton className="h-96 rounded-lg" />;
  if (error || !data) return <Alert tone="danger" title="Could not load this customer" onRetry={() => refetch()}>{getApiError(error)}</Alert>;

  const c = data.customer;

  const voidPayment = async () => {
    if (!voiding) return;
    setBusy(true);
    setProblem("");
    try {
      const r = await customerApi.voidPayment(voiding.id, reason.trim());
      toast.success(r.applied ? "Payment voided" : "Sent to the owner for approval");
      for (const key of ["statement", "debtors", "customers", "pending-count", "requests"]) queryClient.invalidateQueries({ queryKey: [key] });
      setVoiding(null);
      setReason("");
    } catch (err) {
      setProblem(getApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Link href="/dashboard/customers" className="inline-flex min-h-11 items-center gap-1 text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Customers
      </Link>
      <PageHeader
        title={c.name}
        description={[c.area, c.phone ? `+${c.phone}` : "No phone number", c.creditLimit ? `limit ${formatNaira(c.creditLimit)}` : null].filter(Boolean).join(" · ")}
        actions={<Button variant="secondary" onClick={() => setEditing(true)}>Edit</Button>}
      />

      <section className="grid gap-3 sm:grid-cols-2" aria-label="Balance">
        <StatCard label="Owes now" value={formatNaira(data.balance)} tone={data.balance > 0 ? "warning" : "success"}
          note={data.balance > 0 ? `Oldest unpaid ${data.since ? formatDate(data.since) : ""}, ${data.daysOwing} ${data.daysOwing === 1 ? "day" : "days"}` : "Fully paid up"} />
        <Card className="flex flex-col justify-center gap-2 p-4">
          <RemindButton customerId={id} url={data.whatsappUrl} size="md" />
          {data.balance > 0 && <Button onClick={() => setPaying(true)}>Record payment</Button>}
          {isOwner && <Button variant="secondary" onClick={() => setOpening(true)}>Add what they owed before</Button>}
        </Card>
      </section>

      <Card className="p-5">
        <h2 className="mb-3 font-display text-lg font-bold">Statement</h2>
        {data.entries.length === 0 ? (
          <p className="text-muted-foreground">Nothing yet. When goods are given on credit they appear here.</p>
        ) : (
          <ul className="divide-y divide-border">
            {data.entries.map((e) => (
              <li key={`${e.type}-${e.id}`} className="flex flex-wrap items-start justify-between gap-2 py-3">
                <div className={e.isVoid ? "text-muted-foreground line-through" : ""}>
                  {e.type === "CREDIT" ? (
                    <>
                      <p className="font-semibold">
                        {e.invoiceNumber ? `Sale ${e.invoiceNumber}` : e.dispatchNumber ? `Dispatch ${e.dispatchNumber}` : "On credit"}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {formatDate(e.date)}
                        {e.saleTotal !== null && e.paidAtTill !== null && e.paidAtTill > 0 && ` · ${formatNaira(e.saleTotal)} bought, ${formatNaira(e.paidAtTill)} paid at the till`}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold">Payment · {PAYMENT_LABELS[e.method]}</p>
                      <p className="text-sm text-muted-foreground">{formatDate(e.date)} · taken by {e.by}{e.note ? ` · ${e.note}` : ""}{e.isVoid && e.voidReason ? ` · voided: ${e.voidReason}` : ""}</p>
                    </>
                  )}
                </div>
                <div className="text-right tabular-nums">
                  <p className={`font-semibold ${e.isVoid ? "text-muted-foreground line-through" : e.type === "PAYMENT" ? "text-success-soft-foreground" : ""}`}>
                    {e.type === "PAYMENT" ? "−" : "+"}{formatNaira(e.amount)}
                  </p>
                  {e.isVoid ? <Badge tone="neutral">Voided</Badge> : <p className="text-sm text-muted-foreground">Balance {formatNaira(e.balanceAfter)}</p>}
                  {e.type === "PAYMENT" && !e.isVoid && (
                    <Button variant="link" className="mt-1" onClick={() => setVoiding(e)}>{isOwner ? "Void" : "Request void"}</Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {paying && <PaymentDialog customerId={id} name={c.name} balance={data.balance} onClose={() => setPaying(false)} />}
      {opening && <OpeningBalanceDialog customerId={id} name={c.name} onClose={() => setOpening(false)} />}
      {editing && <CustomerForm customer={c} onClose={() => setEditing(false)} />}
      {voiding && (
        <Modal
          open
          onOpenChange={(o) => !o && setVoiding(null)}
          title={isOwner ? "Void this payment?" : "Request to void this payment"}
          description={isOwner ? "The debt comes back. Recorded with your reason." : "The owner decides. Nothing changes until they approve."}
          size="sm"
          footer={
            <>
              <Button variant="secondary" onClick={() => setVoiding(null)}>Cancel</Button>
              <Button onClick={voidPayment} loading={busy} disabled={reason.trim().length < 3}>{isOwner ? "Void payment" : "Send to owner"}</Button>
            </>
          }
        >
          <div className="space-y-3">
            {problem && <Alert tone="danger">{problem}</Alert>}
            <p className="font-semibold">{formatNaira(voiding.amount)}, {formatDate(voiding.date)}</p>
            <Field label="Reason" required><Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} /></Field>
          </div>
        </Modal>
      )}
    </div>
  );
}
