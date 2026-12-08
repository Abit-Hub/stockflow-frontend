"use client";

import { formatDateTime, formatNaira, formatStock } from "@/lib/format";
import type { AuditData, AuditEntry } from "@/types";
import type { Names } from "@/lib/api/review.api";

type L = { productId: string; loadedPacks: number; returnedPacks: number };
const lines = (x: AuditData | null | undefined): L[] => (Array.isArray(x?.lines) ? x.lines : []);

/** "15g: returned 1 ctn → 2 ctn" for every size that changed. */
function lineChanges(before: AuditData | null, after: AuditData | null, names: Names, perCarton: (id: string) => number | null) {
  const out: string[] = [];
  const b = new Map(lines(before).map((l) => [l.productId, l]));
  const a = new Map(lines(after).map((l) => [l.productId, l]));
  for (const id of new Set([...b.keys(), ...a.keys()])) {
    const name = names[id] ?? "A size";
    const was = b.get(id);
    const now = a.get(id);
    const f = (n: number) => formatStock(n, perCarton(id));
    if (!was && now) out.push(`${name}: added, loaded ${f(now.loadedPacks)}`);
    else if (was && !now) out.push(`${name}: removed`);
    else if (was && now) {
      if (was.loadedPacks !== now.loadedPacks) out.push(`${name}: loaded ${f(was.loadedPacks)} → ${f(now.loadedPacks)}`);
      if (was.returnedPacks !== now.returnedPacks) out.push(`${name}: returned ${f(was.returnedPacks)} → ${f(now.returnedPacks)}`);
    }
  }
  return out;
}

export function describe(e: AuditEntry, names: Names): { title: string; details: string[] } {
  const pc = () => null;
  const money = (v: unknown) => formatNaira(Number(v ?? 0));
  switch (e.action) {
    case "dispatch.create":
      return { title: "Loaded out", details: lines(e.after).map((l) => `${names[l.productId] ?? "A size"}: ${formatStock(l.loadedPacks, null)} packs`) };
    case "dispatch.lines":
      return { title: "Changed loaded or returned", details: lineChanges(e.before, e.after, names, pc) };
    case "dispatch.reconcile":
      return { title: "Settled up", details: [`Expected ${money(e.after?.expected)}, cash ${money(e.after?.cash)}, transfers ${money(e.after?.transfer)}`] };
    case "dispatch.cancel":
      return { title: "Cancelled, stock returned", details: [] };
    case "dispatch.correction": {
      const d = lineChanges(e.before, e.after, names, pc);
      if (e.before?.cash !== undefined && Number(e.before.cash) !== Number(e.after?.cash)) d.push(`Cash ${money(e.before.cash)} → ${money(e.after?.cash)}`);
      if (e.before?.transfer !== undefined && Number(e.before.transfer) !== Number(e.after?.transfer)) d.push(`Transfers ${money(e.before.transfer)} → ${money(e.after?.transfer)}`);
      if (e.after?.reason) d.push(`Reason: ${e.after.reason}`);
      return { title: e.after?.approvedById ? "Correction approved" : "Correction", details: d };
    }
    case "editrequest.create":
      return { title: "Asked for a correction", details: e.after?.reason ? [`Reason: ${e.after.reason}`] : [] };
    case "editrequest.reject":
      return { title: "Correction rejected", details: e.after?.note ? [`Note: ${e.after.note}`] : [] };
    case "expense.create":
      return { title: "Added an expense", details: [`${e.after?.item}: ${money(e.after?.amount)}`] };
    case "expense.update": {
      const d: string[] = [];
      if (e.before?.item !== e.after?.item) d.push(`Item: ${e.before?.item} → ${e.after?.item}`);
      if (Number(e.before?.amount) !== Number(e.after?.amount)) d.push(`Amount: ${money(e.before?.amount)} → ${money(e.after?.amount)}`);
      if (e.before?.category !== e.after?.category) d.push(`Category: ${e.before?.category} → ${e.after?.category}`);
      if (e.after?.reason) d.push(`Reason: ${e.after.reason}`);
      return { title: e.after?.approvedById ? "Expense changed (approved)" : "Expense changed", details: d };
    }
    case "expense.void":
      return { title: "Voided an expense", details: [`${e.before?.item}: ${money(e.before?.amount)}`, ...(e.after?.reason ? [`Reason: ${e.after.reason}`] : [])] };
    case "day.close":
      return { title: `Closed ${e.entityId}`, details: [] };
    case "day.reopen":
      return { title: `Reopened ${e.entityId}`, details: e.after?.reason ? [`Reason: ${e.after.reason}`] : [] };
    default:
      return { title: e.action, details: [] };
  }
}

export function History({ entries, names }: { entries: AuditEntry[]; names: Names }) {
  if (entries.length === 0) return <p className="text-muted-foreground">Nothing recorded yet.</p>;
  return (
    <ol className="space-y-4">
      {entries.map((e) => {
        const d = describe(e, names);
        return (
          <li key={e.id} className="border-l-2 border-border pl-4">
            <p className="font-semibold">{d.title}</p>
            <p className="text-sm text-muted-foreground">
              {e.user.name} · {formatDateTime(e.createdAt)}
            </p>
            {d.details.length > 0 && (
              <ul className="mt-1 space-y-0.5 text-sm">
                {d.details.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}
