"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { customerApi } from "@/lib/api";
import { formatNaira } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import type { Customer } from "@/types";
import { Alert, Button, Field, Input, Select } from "@/components/ui";

export const CUSTOMERS_KEY = ["customers"] as const;

/** Choose who owes: from the list, or add a new customer on the spot. */
export function CustomerPicker({
  value,
  onChange,
  label = "Customer",
  required,
}: {
  value: string;
  onChange: (id: string, customer?: Customer) => void;
  label?: string;
  required?: boolean;
}) {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: CUSTOMERS_KEY, queryFn: () => customerApi.list() });
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const create = async () => {
    setBusy(true);
    setProblem("");
    try {
      const c = await customerApi.create({ name: name.trim(), phone: phone.trim() || null });
      await queryClient.invalidateQueries({ queryKey: CUSTOMERS_KEY });
      onChange(c.id, c);
      setAdding(false);
      setName("");
      setPhone("");
    } catch (err) {
      setProblem(getApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const chosen = data?.find((c) => c.id === value);

  return (
    <div className="space-y-2">
      <Field label={label} required={required}>
        <Select value={value} onChange={(e) => onChange(e.target.value, data?.find((c) => c.id === e.target.value))} disabled={isLoading}>
          <option value="">{isLoading ? "Loading…" : "Choose a customer"}</option>
          {data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.area ? ` · ${c.area}` : ""}
              {c.balance > 0 ? ` · owes ${formatNaira(c.balance)}` : ""}
            </option>
          ))}
        </Select>
      </Field>
      {error && <Alert tone="danger">{getApiError(error)}</Alert>}
      {chosen && chosen.creditLimit !== null && (
        <p className="text-sm text-muted-foreground tabular-nums">
          Limit {formatNaira(chosen.creditLimit)} · owes {formatNaira(chosen.balance)}
        </p>
      )}
      {!adding ? (
        <Button type="button" variant="link" className="-ml-4" onClick={() => setAdding(true)}>
          <UserPlus /> New customer
        </Button>
      ) : (
        <div className="space-y-3 rounded-md border border-border p-3">
          {problem && <Alert tone="danger">{problem}</Alert>}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="off" />
            </Field>
            <Field label="WhatsApp number" hint="Used for reminders.">
              <Input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} autoComplete="off" />
            </Field>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={() => setAdding(false)}>Cancel</Button>
            <Button type="button" onClick={create} loading={busy} disabled={name.trim().length < 2}>Add customer</Button>
          </div>
        </div>
      )}
    </div>
  );
}
