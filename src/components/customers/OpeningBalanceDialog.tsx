"use client";

import { useState } from "react";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { customerApi } from "@/lib/api";
import { getApiError } from "@/lib/utils";
import { Alert, Button, Field, Input, Modal, MoneyInput, useToast } from "@/components/ui";

/** What a customer already owed before the book was entered. Dated before the first page, so it ages from then. */
export function OpeningBalanceDialog({ customerId, name, onClose }: { customerId: string; name: string; onClose: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const value = Number(amount.replace(/,/g, ""));
  const valid = value > 0 && /^\d{4}-\d{2}-\d{2}$/.test(date);

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await customerApi.openingBalance(customerId, { amount: value, date, note: note.trim() || undefined });
      toast.success("Opening balance recorded");
      for (const key of ["statement", "debtors", "customers"]) await queryClient.invalidateQueries({ queryKey: [key] });
      onClose();
    } catch (err) {
      setError(getApiError(err));
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onOpenChange={(o) => !o && onClose()}
      title={`What ${name} owed before`}
      description="The amount they already owed on the day you start entering the book. It is not new credit, so the credit limit does not apply. Each customer can have one."
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={busy} disabled={!valid}>Record</Button>
        </>
      }
    >
      <div className="space-y-3">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Amount owed (₦)" required><MoneyInput value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="As at" required hint="Use the day before the first page you are entering."><Input type="date" value={date} max={format(new Date(), "yyyy-MM-dd")} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Note"><Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={150} placeholder="From the old book" /></Field>
      </div>
    </Modal>
  );
}
