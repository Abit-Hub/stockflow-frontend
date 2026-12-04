"use client";

import { Plus, Trash2 } from "lucide-react";
import { CustomerPicker } from "@/components/customers/CustomerPicker";
import { IconButton, Button, Field, MoneyInput } from "@/components/ui";

export interface CreditDraft {
  key: string;
  customerId: string;
  amount: string;
}

let n = 0;
export const newCreditDraft = (customerId = "", amount = ""): CreditDraft => ({ key: `c${++n}`, customerId, amount });

/** Goods the rep left with a customer to pay later: who, and how much. */
export function CreditLines({ lines, onChange }: { lines: CreditDraft[]; onChange: (lines: CreditDraft[]) => void }) {
  const set = (key: string, patch: Partial<CreditDraft>) => onChange(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  return (
    <div className="min-w-0 space-y-3">
      {lines.map((l, i) => (
        <div key={l.key} className="space-y-2 rounded-md border border-border p-3">
          <CustomerPicker value={l.customerId} onChange={(id) => set(l.key, { customerId: id })} label={`Customer ${i + 1}`} required />
          <div className="flex items-end gap-2">
            <Field label="Amount on credit" className="flex-1">
              <MoneyInput value={l.amount} onChange={(e) => set(l.key, { amount: e.target.value })} />
            </Field>
            <IconButton aria-label="Remove this credit" variant="secondary" onClick={() => onChange(lines.filter((x) => x.key !== l.key))}>
              <Trash2 />
            </IconButton>
          </div>
        </div>
      ))}
      <Button type="button" variant="secondary" onClick={() => onChange([...lines, newCreditDraft()])}>
        <Plus /> Add customer on credit
      </Button>
    </div>
  );
}

/** Only complete lines count, merged per customer. */
export const toCredits = (lines: CreditDraft[]) =>
  lines.filter((l) => l.customerId && Number(l.amount.replace(/,/g, "")) > 0).map((l) => ({ customerId: l.customerId, amount: Number(l.amount.replace(/,/g, "")) }));

export const creditTotal = (lines: CreditDraft[]) => toCredits(lines).reduce((s, l) => s + l.amount, 0);
