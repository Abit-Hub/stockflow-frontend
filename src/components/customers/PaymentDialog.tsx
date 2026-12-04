"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { customerApi } from "@/lib/api";
import { formatNaira, PAYMENT_LABELS, RECEIPT_METHODS } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import { Alert, Button, Field, Input, Modal, MoneyInput, SegmentedControl, useToast } from "@/components/ui";

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

/** Record money received from a customer. Cannot be more than they owe. */
export function PaymentDialog({ customerId, name, balance, onClose }: { customerId: string; name: string; balance: number; onClose: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"CASH" | "TRANSFER" | "POS">("TRANSFER");
  const [note, setNote] = useState("");
  const [clientId] = useState(newId); // a retry of this payment reuses the id, so it is never recorded twice
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const value = Number(amount.replace(/,/g, ""));
  const over = value > balance;

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await customerApi.pay(customerId, { amount: value, method, note: note.trim() || undefined, clientId }, name);
      toast.success(r.queued ? "No signal: payment saved on this phone and will be sent when you are online" : value === balance ? `${name} has paid in full` : "Payment recorded");
      for (const key of ["debtors", "customers", "statement", "report"]) queryClient.invalidateQueries({ queryKey: [key] });
      onClose();
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Payment from ${name}`}
      description={`Owes ${formatNaira(balance)}`}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={busy} disabled={!(value > 0) || over}>Record payment</Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Amount received" required error={over ? `More than they owe (${formatNaira(balance)})` : undefined}>
          <MoneyInput value={amount} onChange={(e) => setAmount(e.target.value)} data-autofocus />
        </Field>
        <Button type="button" variant="secondary" size="sm" onClick={() => setAmount(String(balance))}>Full balance, {formatNaira(balance)}</Button>
        <SegmentedControl label="Paid by" value={method} onChange={setMethod} options={RECEIPT_METHODS.map((m) => ({ value: m, label: PAYMENT_LABELS[m] }))} />
        <Field label="Note"><Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} /></Field>
      </div>
    </Modal>
  );
}
