"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, UserPlus } from "lucide-react";
import { customerApi } from "@/lib/api";
import { CUSTOMERS_KEY, CustomerPicker } from "@/components/customers/CustomerPicker";
import { formatNaira } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import type { NameMatch } from "@/lib/api/intake.api";
import type { EditEntry, EditPayment } from "@/lib/ledgerPage";
import { count } from "@/lib/ledgerPage";
import { Alert, Button, Card, Field, Input, MoneyInput, Select } from "@/components/ui";

const SECTIONS = [
  { value: "credit", label: "On credit" },
  { value: "transfer", label: "Transfer" },
  { value: "pos", label: "POS (card)" },
  { value: "cash", label: "Cash" },
  { value: "sale", label: "Cash sale" },
] as const;

/** Who a name in the book is: a close match to confirm, someone else from the list, or a new customer. */
function WhoIsThis({ name, customerId, candidates, onChange }: { name: string; customerId: string; candidates: NameMatch["candidates"]; onChange: (id: string, candidates?: NameMatch["candidates"]) => void }) {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: CUSTOMERS_KEY, queryFn: () => customerApi.list() });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [other, setOther] = useState(false);
  const chosen = data?.find((c) => c.id === customerId);

  const addNew = async () => {
    setBusy(true);
    setProblem("");
    try {
      const c = await customerApi.create({ name: name.trim(), phone: null });
      await queryClient.invalidateQueries({ queryKey: CUSTOMERS_KEY });
      onChange(c.id);
    } catch (err) {
      setProblem(getApiError(err));
    } finally {
      setBusy(false);
    }
  };

  if (customerId) {
    return (
      <p className="flex min-h-11 flex-wrap items-center gap-2 text-sm">
        <Check className="size-4 text-success" aria-hidden />
        <span className="font-semibold">{chosen?.name ?? "Customer chosen"}</span>
        <Button type="button" variant="link" onClick={() => { onChange("", candidates); setOther(false); }}>Change</Button>
      </p>
    );
  }
  return (
    <div className="space-y-2">
      {problem && <Alert tone="danger">{problem}</Alert>}
      {candidates.length > 0 && !other && (
        <div className="flex flex-wrap gap-2" role="group" aria-label={`Is “${name}” one of these?`}>
          {candidates.map((c) => (
            <Button key={c.id} type="button" variant="secondary" onClick={() => onChange(c.id)}>Yes, {c.name}</Button>
          ))}
          <Button type="button" variant="link" onClick={() => setOther(true)}>Someone else</Button>
        </div>
      )}
      {(candidates.length === 0 || other) && (
        <>
          {name.trim().length >= 2 && (
            <Button type="button" variant="secondary" onClick={addNew} loading={busy}>
              <UserPlus /> Add “{name.trim()}” as a new customer
            </Button>
          )}
          <CustomerPicker value="" onChange={(id) => id && onChange(id)} label="Or choose an existing customer" />
        </>
      )}
    </div>
  );
}

export function EntryRows({ entries, onChange }: { entries: EditEntry[]; onChange: (entries: EditEntry[]) => void }) {
  const set = (key: string, patch: Partial<EditEntry>) => onChange(entries.map((e) => (e.key === key ? { ...e, ...patch, unclear: false } : e)));
  if (entries.length === 0) return <p className="text-sm text-muted-foreground">No customers were found on the page. If it names any, add them with the button below.</p>;
  return (
    <div className="space-y-3">
      {entries.map((e) => (
        <Card key={e.key} className={`space-y-3 p-4 ${e.unclear ? "border-warning" : ""} ${e.crossedOut ? "opacity-60" : ""}`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-lg font-bold">{e.customerName || "No name"}</p>
              <p className="text-sm text-muted-foreground">
                {e.unclear && "Hard to read · "}
                {e.ticked && "Ticked in the book · "}
                {e.items.length > 0 && `Took ${e.items.map((i) => `${i.size} ${i.cartons ? `${i.cartons} ctn` : ""}${i.loosePacks ? ` ${i.loosePacks} pcs` : ""}`.trim()).join(", ")}`}
              </p>
            </div>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" className="size-5" checked={e.crossedOut} onChange={(ev) => set(e.key, { crossedOut: ev.target.checked })} />
              Struck through, leave out
            </label>
          </div>
          {!e.crossedOut && (
            <>
              <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr]">
                <Field label="Name as written"><Input value={e.customerName} onChange={(ev) => set(e.key, { customerName: ev.target.value })} maxLength={100} /></Field>
                <Field label="How they paid">
                  <Select value={e.section} onChange={(ev) => set(e.key, { section: ev.target.value as EditEntry["section"] })}>
                    {SECTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </Select>
                </Field>
                <Field label="Amount (₦)"><MoneyInput value={e.amount} onChange={(ev) => set(e.key, { amount: ev.target.value })} /></Field>
              </div>
              <WhoIsThis name={e.customerName} customerId={e.customerId} candidates={e.candidates} onChange={(id, candidates) => set(e.key, { customerId: id, candidates: candidates ?? [] })} />
            </>
          )}
        </Card>
      ))}
    </div>
  );
}

export const emptyEntry = (key: string): EditEntry => ({ key, section: "transfer", customerName: "", amount: "", items: [], ticked: false, crossedOut: false, unclear: false, customerId: "", candidates: [] });
export const emptyPayment = (key: string): EditPayment => ({ key, customerName: "", amount: "", date: "", method: "CASH", customerId: "", candidates: [] });

/** Payments the book shows beside an older credit. Each lands on its own date, not on this day. */
export function PaymentRows({ payments, onChange, today }: { payments: EditPayment[]; onChange: (p: EditPayment[]) => void; today: string }) {
  const set = (key: string, patch: Partial<EditPayment>) => onChange(payments.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  return (
    <div className="space-y-3">
      {payments.map((p) => (
        <Card key={p.key} className="space-y-3 p-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_1fr]">
            <Field label="Name as written"><Input value={p.customerName} onChange={(e) => set(p.key, { customerName: e.target.value })} maxLength={100} /></Field>
            <Field label="Amount paid (₦)"><MoneyInput value={p.amount} onChange={(e) => set(p.key, { amount: e.target.value })} /></Field>
            <Field label="Paid on" required hint={p.date ? undefined : "The page gives no date"}><Input type="date" value={p.date} max={today} onChange={(e) => set(p.key, { date: e.target.value })} /></Field>
            <Field label="Paid by">
              <Select value={p.method} onChange={(e) => set(p.key, { method: e.target.value as EditPayment["method"] })}>
                <option value="CASH">Cash</option>
                <option value="TRANSFER">Transfer</option>
                <option value="POS">POS</option>
              </Select>
            </Field>
          </div>
          <WhoIsThis name={p.customerName} customerId={p.customerId} candidates={p.candidates} onChange={(id, candidates) => set(p.key, { customerId: id, candidates: candidates ?? [] })} />
          <Button type="button" variant="link" onClick={() => onChange(payments.filter((x) => x.key !== p.key))}>Remove this payment</Button>
        </Card>
      ))}
      {payments.some((p) => count(p.amount) > 0) && <p className="text-sm text-muted-foreground">Total {formatNaira(payments.reduce((s, p) => s + count(p.amount), 0))}</p>}
    </div>
  );
}
