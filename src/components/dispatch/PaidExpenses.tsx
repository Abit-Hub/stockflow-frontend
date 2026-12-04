"use client";

import { Plus, Trash2 } from "lucide-react";
import { CATEGORIES } from "@/lib/api/expense.api";
import type { ExpenseCategory } from "@/types";
import { Button, Field, IconButton, Input, MoneyInput, Select } from "@/components/ui";

export interface PaidDraft {
  key: string;
  category: ExpenseCategory;
  item: string;
  amount: string;
}

let n = 0;
export const newPaidDraft = (): PaidDraft => ({ key: `e${++n}`, category: "FUEL", item: "", amount: "" });

export const toPaid = (lines: PaidDraft[]) =>
  lines
    .filter((l) => l.item.trim() && Number(l.amount.replace(/,/g, "")) > 0)
    .map((l) => ({ category: l.category, item: l.item.trim(), amount: Number(l.amount.replace(/,/g, "")) }));

export const paidTotal = (lines: PaidDraft[]) => toPaid(lines).reduce((s, l) => s + l.amount, 0);

/** What the rep paid out of the cash collected (fuel, loaders). It leaves the cash to hand in, not the shortfall. */
export function PaidExpenses({ lines, onChange }: { lines: PaidDraft[]; onChange: (lines: PaidDraft[]) => void }) {
  const set = (key: string, patch: Partial<PaidDraft>) => onChange(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  return (
    <div className="min-w-0 space-y-3">
      {lines.map((l, i) => (
        <div key={l.key} className="space-y-2 rounded-md border border-border p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <Field label={`Expense ${i + 1}`}>
              <Select value={l.category} onChange={(e) => set(l.key, { category: e.target.value as ExpenseCategory })}>
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </Select>
            </Field>
            <Field label="What for">
              <Input value={l.item} onChange={(e) => set(l.key, { item: e.target.value })} placeholder="Fuel, loaders…" maxLength={80} />
            </Field>
          </div>
          <div className="flex items-end gap-2">
            <Field label="Amount" className="flex-1">
              <MoneyInput value={l.amount} onChange={(e) => set(l.key, { amount: e.target.value })} />
            </Field>
            <IconButton aria-label={`Remove expense ${i + 1}`} onClick={() => onChange(lines.filter((x) => x.key !== l.key))}>
              <Trash2 />
            </IconButton>
          </div>
        </div>
      ))}
      <Button type="button" variant="secondary" size="sm" onClick={() => onChange([...lines, newPaidDraft()])}>
        <Plus /> Add an expense
      </Button>
    </div>
  );
}
