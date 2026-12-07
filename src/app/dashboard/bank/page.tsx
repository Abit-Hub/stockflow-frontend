"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Search } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useBusiness } from "@/hooks/useBusiness";
import { bankApi, type MatchedLine, type OpenTransfer, type Suggestion } from "@/lib/api/bank.api";
import { parseStatement } from "@/lib/statement";
import { formatDate, formatNaira } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import { Alert, Button, Card, EmptyState, Field, PageHeader, Skeleton, Textarea, useToast } from "@/components/ui";

const REASON: Record<Suggestion["reason"], string> = {
  exact: "Same amount",
  sum: "Adds up to this",
  "with-charge": "Close, a charge may have been taken off",
};

export default function BankPage() {
  const { isDistribution, isLoading: loadingBusiness } = useBusiness();
  const { user } = useAuth();
  // Matching a statement is for owners and managers; a cashier ticks what the POS received
  const canMatch = user?.role === "OWNER" || user?.role === "MANAGER";
  const toast = useToast();
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [matched, setMatched] = useState<MatchedLine[] | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");

  const lines = useMemo(() => parseStatement(text), [text]);
  const open = useQuery({ queryKey: ["bank-unconfirmed"], queryFn: bankApi.unconfirmed, enabled: isDistribution });

  const find = useMutation({
    mutationFn: () => bankApi.match(lines),
    onSuccess: (r) => {
      setMatched(r.lines);
      setDone(new Set());
      setError("");
    },
    onError: (err) => setError(getApiError(err)),
  });

  const tick = useMutation({
    mutationFn: (ids: string[]) => bankApi.confirm(ids, true),
    onSuccess: async (_r, ids) => {
      setDone((d) => new Set([...d, ...ids]));
      toast.success(ids.length === 1 ? "Marked as seen in the bank" : `${ids.length} transfers marked as seen in the bank`);
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["bank-unconfirmed"] }), queryClient.invalidateQueries({ queryKey: ["dispatch-day"] })]);
    },
    onError: (err) => setError(getApiError(err)),
  });

  if (loadingBusiness) return <Skeleton className="h-64 rounded-lg" />;
  if (!isDistribution) return <Alert tone="info" title="Bank checking is for distribution businesses" />;

  // The strongest suggestion for each line, never using the same transfer twice
  const best = (() => {
    if (!matched) return [] as string[][];
    const used = new Set<string>(done);
    const picks: string[][] = [];
    for (const l of matched) {
      const s = l.suggestions.find((x) => x.reason === "exact" && x.entryIds.every((id) => !used.has(id)));
      if (s) {
        s.entryIds.forEach((id) => used.add(id));
        picks.push(s.entryIds);
      }
    }
    return picks;
  })();

  const total = (open.data ?? []).reduce((n, t) => n + t.amount, 0);

  return (
    <div className="space-y-5">
      <PageHeader title="Bank" description="Check the transfers and POS payments recorded against what reached the bank. Nothing is ticked until you tick it." />
      {error && <Alert tone="danger">{error}</Alert>}

      {canMatch && (
      <Card className="space-y-3 p-5">
        <h2 className="font-display text-lg font-bold">Match a bank statement</h2>
        <Field label="Paste the credits from your statement" hint="One credit per line, with the amount and the sender's name, for example “100,000 TRF FROM WINCARE PHARMACY”. Dates and reference numbers are ignored. Leave out money that went out.">
          <Textarea rows={6} value={text} onChange={(e) => { setText(e.target.value); setMatched(null); }} placeholder={"100,000 TRF FROM WINCARE PHARMACY\n40,000 KEN-J"} />
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => find.mutate()} disabled={lines.length === 0} loading={find.isPending}><Search /> Find matches</Button>
          {text.trim() && <span className="text-sm text-muted-foreground">{lines.length} credit{lines.length === 1 ? "" : "s"} found</span>}
        </div>
      </Card>
      )}

      {canMatch && matched && (
        <section className="space-y-3" aria-label="Matches">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold">Matches</h2>
            {best.length > 0 && (
              <Button onClick={() => tick.mutate(best.flat())} loading={tick.isPending}>
                <CheckCircle2 /> Tick the {best.length} same-amount match{best.length === 1 ? "" : "es"}
              </Button>
            )}
          </div>
          {matched.map((l) => {
            const live = l.suggestions.filter((s) => s.entryIds.every((id) => !done.has(id)));
            const settled = l.suggestions.length > 0 && live.length === 0;
            return (
              <Card key={l.index} className="space-y-2 p-4">
                <p className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold">{l.narration ?? "No name"}</span>
                  <strong className="tabular-nums">{formatNaira(l.amount)}</strong>
                </p>
                {settled && <p className="text-sm text-success-soft-foreground">Ticked.</p>}
                {l.suggestions.length === 0 && <p className="text-sm text-muted-foreground">No recorded transfer matches this. It may be a payment nobody recorded, or one that is already ticked.</p>}
                {live.map((s) => (
                  <div key={s.entryIds.join("+")} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface-2 p-3">
                    <div>
                      <p className="font-semibold">{s.customerName}{s.entryIds.length > 1 && ` · ${s.entryIds.length} transfers`}</p>
                      <p className="text-sm text-muted-foreground tabular-nums">
                        {REASON[s.reason]} · {formatNaira(s.amount)}
                        {s.difference !== 0 && ` · bank ${s.difference > 0 ? "has" : "is short"} ${formatNaira(Math.abs(s.difference))}`}
                      </p>
                    </div>
                    <Button variant="secondary" onClick={() => tick.mutate(s.entryIds)} disabled={tick.isPending}>Tick</Button>
                  </div>
                ))}
              </Card>
            );
          })}
        </section>
      )}

      <section className="space-y-3" aria-label="Transfers not yet seen in the bank">
        <h2 className="font-display text-lg font-bold">Not yet seen in the bank</h2>
        {open.isLoading ? (
          <Skeleton className="h-32 rounded-lg" />
        ) : open.error ? (
          <Alert tone="danger" onRetry={() => open.refetch()}>{getApiError(open.error)}</Alert>
        ) : (open.data ?? []).length === 0 ? (
          <Card><EmptyState icon={<CheckCircle2 />} title="Every recorded transfer and POS payment has been seen in the bank" /></Card>
        ) : (
          <Card className="divide-y divide-border">
            <p className="px-4 py-3 text-sm text-muted-foreground">{open.data!.length} payment{open.data!.length === 1 ? "" : "s"} · {formatNaira(total)}. Oldest first.</p>
            {open.data!.map((t: OpenTransfer) => (
              <div key={t.id} className="flex min-h-11 flex-wrap items-center justify-between gap-2 px-4 py-2 tabular-nums">
                <div>
                  <p className="font-semibold">{t.customerName}</p>
                  <p className="text-sm text-muted-foreground">{formatDate(t.date)} · {t.method === "POS" ? "POS" : "Transfer"} · {t.repName}</p>
                </div>
                <div className="flex items-center gap-3">
                  <strong>{formatNaira(t.amount)}</strong>
                  <Button variant="secondary" onClick={() => tick.mutate([t.id])} disabled={tick.isPending}>Seen in the bank</Button>
                </div>
              </div>
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}
