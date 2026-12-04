"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { customerApi } from "@/lib/api";
import { getApiError } from "@/lib/utils";
import type { Customer } from "@/types";
import { Alert, Button, Field, Input, Modal, MoneyInput, Textarea, useToast } from "@/components/ui";

/** Add a customer, or edit one. The phone is the WhatsApp number reminders go to. */
export function CustomerForm({ customer, onClose }: { customer?: Pick<Customer, "id" | "name" | "phone" | "area" | "creditLimit" | "notes">; onClose: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [name, setName] = useState(customer?.name ?? "");
  const [phone, setPhone] = useState(customer?.phone ? `0${customer.phone.replace(/^234/, "")}` : customer?.phone ?? "");
  const [area, setArea] = useState(customer?.area ?? "");
  const [limit, setLimit] = useState(customer?.creditLimit ? String(customer.creditLimit) : "");
  const [notes, setNotes] = useState(customer?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    setBusy(true);
    setError("");
    const body = {
      name: name.trim(),
      phone: phone.trim() || null,
      area: area.trim() || null,
      creditLimit: limit.trim() ? Number(limit.replace(/,/g, "")) : null,
      notes: notes.trim() || null,
    };
    try {
      if (customer) await customerApi.update(customer.id, body);
      else await customerApi.create(body);
      toast.success(customer ? "Customer updated" : "Customer added");
      for (const key of ["customers", "debtors", "statement"]) queryClient.invalidateQueries({ queryKey: [key] });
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
      title={customer ? "Edit customer" : "New customer"}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save} loading={busy} disabled={name.trim().length < 2}>Save</Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Name" required><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="off" data-autofocus /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="WhatsApp number" hint="Like 0803 123 4567. Reminders open a chat with this number.">
            <Input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} autoComplete="off" />
          </Field>
          <Field label="Area"><Input value={area} onChange={(e) => setArea(e.target.value)} maxLength={80} /></Field>
        </div>
        <Field label="Credit limit" hint="The most they may owe at once. Leave empty for no limit.">
          <MoneyInput value={limit} onChange={(e) => setLimit(e.target.value)} />
        </Field>
        <Field label="Notes"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} /></Field>
      </div>
    </Modal>
  );
}
