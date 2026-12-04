"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Receipt } from "lucide-react";
import { categoryLabel, CATEGORIES, expenseApi } from "@/lib/api/expense.api";
import { formatNaira } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import type { DaySheet, Expense, ExpenseCategory } from "@/types";
import { Alert, Badge, Button, Card, Field, Input, Modal, MoneyInput, Select, Textarea, useToast } from "@/components/ui";

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

/** The day's running costs, with a quick add and the net next to it. */
export function Expenses({ day, isOwner }: { day: DaySheet; isOwner: boolean }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [category, setCategory] = useState<ExpenseCategory>("FUEL");
  const [item, setItem] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [clientId, setClientId] = useState(newId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<{ expense: Expense; mode: "edit" | "void" } | null>(null);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["dispatch-day"] });
    queryClient.invalidateQueries({ queryKey: ["history"] });
    queryClient.invalidateQueries({ queryKey: ["pending-count"] });
    queryClient.invalidateQueries({ queryKey: ["requests"] });
  };

  const add = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await expenseApi.create({ date: day.date, category, item: item.trim(), amount: Number(amount), note: note.trim() || undefined, clientId });
      toast.success(r.queued ? "No signal: expense saved on this phone and will be sent when you are online" : "Expense added");
      setItem("");
      setAmount("");
      setNote("");
      setClientId(newId()); // a new entry gets a new id; a retry of this one reuses it
      refresh();
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const closed = !!day.closed;
  const live = day.expenses.items.filter((e) => !e.isVoid);

  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-bold">
          <Receipt className="mr-2 inline size-5" aria-hidden />
          Expenses
        </h2>
        <p className="tabular-nums">
          Total <strong className="font-display text-xl">{formatNaira(day.expenses.total)}</strong>
        </p>
      </div>

      {day.expenses.items.length === 0 ? (
        <p className="text-muted-foreground">No expenses recorded for this day.</p>
      ) : (
        <ul className="divide-y divide-border">
          {day.expenses.items.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className={e.isVoid ? "text-muted-foreground line-through" : ""}>
                <p className="font-semibold">{e.item}</p>
                <p className="text-sm text-muted-foreground">
                  {categoryLabel(e.category)} · {e.createdBy.name}
                  {e.note && ` · ${e.note}`}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {e.isVoid && <Badge tone="neutral">Voided</Badge>}
                <span className={`font-semibold tabular-nums ${e.isVoid ? "text-muted-foreground line-through" : ""}`}>{formatNaira(e.amount)}</span>
                {!e.isVoid && (
                  <>
                    <Button variant="secondary" size="sm" onClick={() => setEditing({ expense: e, mode: "edit" })}>{isOwner ? "Edit" : "Request edit"}</Button>
                    <Button variant="secondary" size="sm" onClick={() => setEditing({ expense: e, mode: "void" })}>{isOwner ? "Void" : "Request void"}</Button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-md bg-surface-2 px-3 py-2 tabular-nums" role="status">
        <span>Sold {formatNaira(day.totals.expected)} − expenses {formatNaira(day.expenses.total)}</span>
        <strong className="font-display text-lg">Net {formatNaira(day.net)}</strong>
      </div>

      {closed ? (
        <Alert tone="info">This day is closed, so new expenses cannot be added. {isOwner ? "Reopen the day to add one." : "Ask the owner."}</Alert>
      ) : (
        <form
          className="space-y-3 border-t border-border pt-4"
          onSubmit={(ev) => {
            ev.preventDefault();
            add();
          }}
        >
          {error && <Alert tone="danger">{error}</Alert>}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Category">
              <Select value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </Select>
            </Field>
            <Field label="What for" required>
              <Input value={item} onChange={(e) => setItem(e.target.value)} maxLength={80} placeholder="Fuel, steering oil, workers…" required />
            </Field>
            <Field label="Amount" required>
              <MoneyInput value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </Field>
            <Field label="Note">
              <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
            </Field>
          </div>
          <Button type="submit" block loading={busy} disabled={!item.trim() || !(Number(amount) > 0)}>
            <Plus /> Add expense
          </Button>
        </form>
      )}
      {live.length === 0 && closed && null}

      {editing && <ChangeModal key={editing.expense.id + editing.mode} {...editing} isOwner={isOwner} onClose={() => setEditing(null)} onDone={refresh} />}
    </Card>
  );
}

function ChangeModal({ expense, mode, isOwner, onClose, onDone }: { expense: Expense; mode: "edit" | "void"; isOwner: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [item, setItem] = useState(expense.item);
  const [amount, setAmount] = useState(String(Number(expense.amount)));
  const [category, setCategory] = useState<ExpenseCategory>(expense.category);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const unchanged = item.trim() === expense.item && Number(amount) === Number(expense.amount) && category === expense.category;
  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const r =
        mode === "void"
          ? await expenseApi.void(expense.id, reason.trim())
          : await expenseApi.update(expense.id, {
              reason: reason.trim(),
              item: item.trim() !== expense.item ? item.trim() : undefined,
              amount: Number(amount) !== Number(expense.amount) ? Number(amount) : undefined,
              category: category !== expense.category ? category : undefined,
            });
      toast.success(r.applied ? (mode === "void" ? "Expense voided" : "Expense updated") : "Sent to the owner for approval");
      onDone();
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
      title={mode === "void" ? (isOwner ? "Void this expense?" : "Request to void") : isOwner ? "Edit expense" : "Request an edit"}
      description={isOwner ? "Applies at once and is recorded with your reason." : "The owner decides. Nothing changes until they approve."}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={busy} disabled={reason.trim().length < 3 || (mode === "edit" && (unchanged || !(Number(amount) > 0)))}>
            {mode === "void" ? (isOwner ? "Void expense" : "Send to owner") : isOwner ? "Save" : "Send to owner"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <p className="font-semibold">{expense.item} · {formatNaira(expense.amount)}</p>
        {mode === "edit" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Category">
              <Select value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </Select>
            </Field>
            <Field label="What for"><Input value={item} onChange={(e) => setItem(e.target.value)} maxLength={80} /></Field>
            <Field label="Amount"><MoneyInput value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          </div>
        )}
        <Field label="Reason" required>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
        </Field>
      </div>
    </Modal>
  );
}
