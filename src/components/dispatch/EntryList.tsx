"use client";

import Link from "next/link";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Circle } from "lucide-react";
import { dispatchApi } from "@/lib/api";
import { formatNaira } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import type { DispatchEntry } from "@/types";
import { Alert, useToast } from "@/components/ui";

const METHOD: Record<DispatchEntry["method"], string> = { CASH: "Cash", TRANSFER: "Transfer", POS: "POS", CREDIT: "On credit" };

/** Who bought and how they paid on one dispatch. A transfer or POS payment can be ticked once it shows in the bank. */
export function EntryList({ dispatchId, entries, canTick }: { dispatchId: string; entries: DispatchEntry[]; canTick: boolean }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  const tick = async (e: DispatchEntry) => {
    setBusy(e.id);
    setError("");
    try {
      await dispatchApi.confirmEntry(dispatchId, e.id, !e.bankConfirmed);
      toast.success(e.bankConfirmed ? "Tick removed" : "Marked as seen in the bank");
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["dispatch-day"] }), queryClient.invalidateQueries({ queryKey: ["dispatch", dispatchId] }), queryClient.invalidateQueries({ queryKey: ["bank-unconfirmed"] })]);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setBusy(null);
    }
  };

  if (entries.length === 0) return null;
  return (
    <div className="space-y-2">
      {error && <Alert tone="danger">{error}</Alert>}
      <ul className="divide-y divide-border tabular-nums">
        {entries.map((e) => (
          <li key={e.id} className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
            <div className="min-w-0">
              <Link href={`/dashboard/customers/${e.customer.id}`} className="font-semibold underline-offset-4 hover:underline">{e.customer.name}</Link>
              <p className="text-sm text-muted-foreground">
                {METHOD[e.method]}
                {e.lines.length > 0 && ` · ${e.lines.map((l) => `${l.product.name} ${l.packs}`).join(", ")}`}
                {e.note && ` · ${e.note}`}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <strong>{formatNaira(e.amount)}</strong>
              {(e.method === "TRANSFER" || e.method === "POS") &&
                (canTick ? (
                  <button
                    type="button"
                    onClick={() => tick(e)}
                    disabled={busy === e.id}
                    aria-pressed={e.bankConfirmed}
                    className={`inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-sm font-semibold ${e.bankConfirmed ? "text-success-soft-foreground" : "text-warning-soft-foreground"}`}
                  >
                    {e.bankConfirmed ? <CheckCircle2 className="size-5" aria-hidden /> : <Circle className="size-5" aria-hidden />}
                    {e.bankConfirmed ? "In the bank" : "Not in the bank yet"}
                  </button>
                ) : (
                  <span className="text-sm text-muted-foreground">{e.bankConfirmed ? "In the bank" : "Not in the bank yet"}</span>
                ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
