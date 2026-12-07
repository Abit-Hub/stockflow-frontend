"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check } from "lucide-react";
import { dispatchApi, reviewApi } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { Lock } from "lucide-react";
import { CorrectionModal } from "@/components/dispatch/CorrectionModal";
import { History } from "@/components/dispatch/History";
import { PaidExpenses, paidTotal, toPaid, type PaidDraft } from "@/components/dispatch/PaidExpenses";
import { CreditLines, creditTotal, toCredits, type CreditDraft } from "@/components/dispatch/CreditLines";
import { EntryList } from "@/components/dispatch/EntryList";
import { formatDate, formatDateTime, formatNaira, formatStock } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import { PackQuantity } from "@/components/products/PackQuantity";
import { DispatchStatusBadge } from "@/components/dispatch/status";
import type { Dispatch } from "@/types";
import { Alert, Button, Card, ConfirmDialog, Field, MoneyInput, PageHeader, Skeleton, useToast } from "@/components/ui";

interface Draft {
  loaded: string;
  returned: string;
}

export default function DispatchPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["dispatch", id], queryFn: () => dispatchApi.get(id) });

  const [draft, setDraft] = useState<Record<string, Draft>>({});
  const [cash, setCash] = useState("");
  const [transfer, setTransfer] = useState("");
  const [creditLines, setCreditLines] = useState<CreditDraft[]>([]);
  const [paidLines, setPaidLines] = useState<PaidDraft[]>([]);
  const [override, setOverride] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<"reconcile" | "cancel" | null>(null);
  const [correcting, setCorrecting] = useState(false);
  const { user } = useAuth();
  const history = useQuery({ queryKey: ["history", id], queryFn: () => reviewApi.history("Dispatch", id) });
  const [actionError, setActionError] = useState("");

  // Reset the editable numbers whenever the saved dispatch changes
  useEffect(() => {
    if (!data) return;
    setDraft(Object.fromEntries(data.lines.map((l) => [l.productId, { loaded: String(l.loadedPacks), returned: String(l.returnedPacks) }])));
  }, [data]);

  if (isLoading) return <Skeleton className="h-96 rounded-lg" />;
  if (error || !data) {
    return (
      <Alert tone="danger" title="Could not load this dispatch" onRetry={() => refetch()}>
        {getApiError(error)}
      </Alert>
    );
  }

  const d: Dispatch = data;
  const open = d.status === "OUT";
  const num = (s: string | undefined) => (s === undefined || s === "" ? 0 : Number(s));

  // What the sheet shows while editing: sold and value from the drafts
  const rows = d.lines.map((l) => {
    const dr = draft[l.productId] ?? { loaded: String(l.loadedPacks), returned: String(l.returnedPacks) };
    const loaded = num(dr.loaded);
    const returned = num(dr.returned);
    const sold = loaded - returned;
    return { l, dr, loaded, returned, sold, amount: sold * Number(l.unitPrice), invalid: returned > loaded };
  });
  const dirty = open && rows.some((r) => r.loaded !== r.l.loadedPacks || r.returned !== r.l.returnedPacks);
  const invalid = rows.some((r) => r.invalid);
  const expected = rows.reduce((s, r) => s + r.amount, 0);
  const collected = num(cash) + num(transfer);
  const credit = creditTotal(creditLines);
  const paid = paidTotal(paidLines);
  const short = expected - collected - credit;
  const ready = cash !== "" && transfer !== "" && paid <= num(cash);

  const refresh = (next: Dispatch) => {
    queryClient.setQueryData(["dispatch", id], next);
    queryClient.invalidateQueries({ queryKey: ["dispatch-day"] });
  };

  const save = async () => {
    setSaving(true);
    setActionError("");
    try {
      const changes = rows
        .filter((r) => r.loaded !== r.l.loadedPacks || r.returned !== r.l.returnedPacks)
        .map((r) => ({ productId: r.l.productId, loadedPacks: r.loaded, returnedPacks: r.returned }));
      const r = await dispatchApi.updateLines(id, changes, `Counts for ${d.number}`);
      if (r.queued) toast.success("No signal: saved on this phone and will be sent when you are online");
      else {
        refresh(r.dispatch);
        toast.success("Saved");
      }
    } catch (err) {
      setActionError(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const run = async (kind: "reconcile" | "cancel") => {
    setSaving(true);
    setActionError("");
    try {
      if (kind === "reconcile") {
        const r = await dispatchApi.reconcile(id, { cashCollected: num(cash), transferCollected: num(transfer), credits: toCredits(creditLines), expenses: toPaid(paidLines), overrideLimit: override || undefined }, `Reconcile ${d.number}`);
        if (r.queued) toast.success("No signal: saved on this phone and will be sent when you are online");
        else {
          refresh(r.dispatch);
          queryClient.invalidateQueries({ queryKey: ["customers"] });
          queryClient.invalidateQueries({ queryKey: ["debtors"] });
          toast.success("Reconciled");
        }
      } else {
        refresh(await dispatchApi.cancel(id));
        toast.success("Cancelled. Stock is back in the warehouse.");
        router.push("/dashboard/dispatch");
      }
      setConfirm(null);
    } catch (err) {
      setActionError(getApiError(err));
      setConfirm(null);
    } finally {
      setSaving(false);
    }
  };

  const shortNow = d.totals.shortfall !== null ? Number(d.totals.shortfall) : short;

  return (
    <div className="space-y-5">
      <Link href="/dashboard/dispatch" className="inline-flex min-h-11 items-center gap-1 text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Dispatch
      </Link>
      <PageHeader
        title={d.repName}
        description={`${d.number} · ${formatDate(d.date)}${d.vehicle ? ` · ${d.vehicle}` : ""}${d.area ? ` · ${d.area}` : ""} · from ${d.fromLocation.name}`}
        actions={<DispatchStatusBadge status={d.status} />}
      />

      {d.stockUntracked && <Alert tone="info">Recorded for a past day. This load-out never changed the warehouse count.</Alert>}
      {actionError && <Alert tone="danger">{actionError}</Alert>}
      {d.dayClosed && (
        <Alert tone="info" title="This day is closed">
          <Lock className="mr-1 inline size-4" aria-hidden />
          {user?.role === "OWNER" ? "You can still correct it with a reason." : "To change anything, send a correction request to the owner."}
        </Alert>
      )}
      {d.status === "CANCELLED" && <Alert tone="info">This load-out was cancelled and its stock went back to the warehouse.</Alert>}

      <ul className="space-y-3" aria-label="Sizes">
        {rows.map(({ l, dr, sold, amount, invalid: bad }) => (
          <li key={l.id}>
            <Card className="p-4">
              <div className="mb-3 flex items-start justify-between gap-3">
                <p className="font-semibold">{l.product.name}</p>
                <p className="text-sm text-muted-foreground tabular-nums">{formatNaira(l.unitPrice)} a pack</p>
              </div>
              {open ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Loaded">
                    <PackQuantity value={dr.loaded} onChange={(v) => setDraft((s) => ({ ...s, [l.productId]: { ...dr, loaded: v } }))} packsPerCarton={l.product.packsPerCarton} />
                  </Field>
                  <Field label="Returned" error={bad ? "More than was loaded" : undefined}>
                    <PackQuantity value={dr.returned} onChange={(v) => setDraft((s) => ({ ...s, [l.productId]: { ...dr, returned: v } }))} packsPerCarton={l.product.packsPerCarton} />
                  </Field>
                </div>
              ) : (
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <div><dt className="text-muted-foreground">Loaded</dt><dd className="font-semibold tabular-nums">{formatStock(l.loadedPacks, l.product.packsPerCarton)}</dd></div>
                  <div><dt className="text-muted-foreground">Returned</dt><dd className="font-semibold tabular-nums">{formatStock(l.returnedPacks, l.product.packsPerCarton)}</dd></div>
                </dl>
              )}
              <p className="mt-3 flex items-baseline justify-between gap-3 rounded-md bg-surface-2 px-3 py-2 tabular-nums" role="status">
                <span>
                  Sold <strong>{formatStock(Math.max(sold, 0), l.product.packsPerCarton)}</strong>
                </span>
                <strong className="font-display text-lg">{formatNaira(open ? amount : l.amount)}</strong>
              </p>
            </Card>
          </li>
        ))}
      </ul>

      {open && dirty && (
        <div className="sticky bottom-24 z-10 lg:bottom-4">
          <Button block size="lg" onClick={save} loading={saving} disabled={invalid}>
            <Check /> Save changes
          </Button>
        </div>
      )}

      {d.status !== "CANCELLED" && (
        <Card className="space-y-4 p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-lg font-bold">{open ? "Count the money" : "Money"}</h2>
            <p className="tabular-nums">
              Expected <strong className="font-display text-xl">{formatNaira(d.status === "RECONCILED" ? d.expectedAmount : expected)}</strong>
            </p>
          </div>

          {open ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Cash collected" required>
                  <MoneyInput value={cash} onChange={(e) => setCash(e.target.value)} />
                </Field>
                <Field label="Transfers received" hint="Enter 0 if none." required>
                  <MoneyInput value={transfer} onChange={(e) => setTransfer(e.target.value)} />
                </Field>
              </div>
              <fieldset className="min-w-0 space-y-3">
                <legend className="font-semibold">Given on credit</legend>
                <p className="text-sm text-muted-foreground">Goods the rep left with a customer to pay later. They are owed, so they are not counted as missing money.</p>
                <CreditLines lines={creditLines} onChange={setCreditLines} />
                {user?.role === "OWNER" && creditLines.length > 0 && (
                  <label className="flex min-h-11 items-center gap-2 text-sm">
                    <input type="checkbox" className="size-5" checked={override} onChange={(e) => setOverride(e.target.checked)} />
                    Allow going over a customer&apos;s credit limit
                  </label>
                )}
              </fieldset>
              <fieldset className="min-w-0 space-y-3">
                <legend className="font-semibold">Paid out of the cash</legend>
                <p className="text-sm text-muted-foreground">Fuel, loaders and other costs the rep paid from the money collected. Enter the cash collected before these. They are saved as today&apos;s expenses and are not counted as missing money.</p>
                <PaidExpenses lines={paidLines} onChange={setPaidLines} />
                {paid > num(cash) && <p className="text-sm text-danger-soft-foreground" role="alert">These come to more than the cash collected.</p>}
              </fieldset>
              {ready && (
                <Alert tone={short > 0 ? "warning" : "success"} title={short > 0 ? `Short by ${formatNaira(short)}` : short < 0 ? `Over by ${formatNaira(-short)}` : "The money matches"}>
                  Collected {formatNaira(collected)}{credit > 0 && <>, on credit {formatNaira(credit)}</>} against {formatNaira(expected)} expected.{paid > 0 && <> Cash to hand in after expenses: <strong>{formatNaira(num(cash) - paid)}</strong>.</>}
                </Alert>
              )}
              <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-between">
                <Button variant="secondary" onClick={() => setConfirm("cancel")} disabled={saving}>
                  Cancel this load-out
                </Button>
                <Button onClick={() => setConfirm("reconcile")} disabled={!ready || dirty || invalid || saving} loading={saving && confirm === "reconcile"}>
                  Reconcile
                </Button>
              </div>
              {dirty && <p className="text-sm text-muted-foreground">Save your changes before reconciling.</p>}
            </>
          ) : (
            <div className="space-y-3">
              <dl className="grid grid-cols-2 gap-3 tabular-nums">
                <div><dt className="text-sm text-muted-foreground">Cash</dt><dd className="font-semibold">{formatNaira(d.cashCollected)}</dd></div>
                <div><dt className="text-sm text-muted-foreground">Transfers</dt><dd className="font-semibold">{formatNaira(d.transferCollected)}</dd></div>
                {!!d.totals.expensesPaid && <div><dt className="text-sm text-muted-foreground">Paid out of the cash</dt><dd className="font-semibold">{formatNaira(d.totals.expensesPaid)}</dd></div>}
                {!!d.totals.expensesPaid && <div><dt className="text-sm text-muted-foreground">Cash handed in</dt><dd className="font-semibold">{formatNaira(d.totals.cashToHandOver ?? 0)}</dd></div>}
              </dl>
              {d.entries && d.entries.length > 0 && (
                <div>
                  <p className="text-sm text-muted-foreground">Who bought and how they paid</p>
                  <EntryList dispatchId={d.id} entries={d.entries} canTick={user?.role === "OWNER" || user?.role === "MANAGER"} />
                </div>
              )}
              {d.credits && d.credits.length > 0 && !(d.entries && d.entries.length > 0) && (
                <div>
                  <p className="text-sm text-muted-foreground">Given on credit</p>
                  <ul className="tabular-nums">
                    {d.credits.map((c) => (
                      <li key={c.id}>
                        <Link href={`/dashboard/customers/${c.customerId}`} className="underline-offset-4 hover:underline">{c.customer.name}</Link>{" "}
                        <strong>{formatNaira(c.amount)}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <Alert tone={shortNow > 0 ? "warning" : "success"} title={shortNow > 0 ? `Short by ${formatNaira(shortNow)}` : shortNow < 0 ? `Over by ${formatNaira(-shortNow)}` : "The money matched"} />
              <p className="text-sm text-muted-foreground">
                Reconciled {d.reconciledAt && formatDateTime(d.reconciledAt)}
                {d.sale && <> · sale {d.sale.invoiceNumber}</>}
              </p>
            </div>
          )}
        </Card>
      )}

      {d.status === "RECONCILED" && (
        <Button variant="secondary" onClick={() => setCorrecting(true)}>
          {user?.role === "OWNER" ? "Correct this dispatch" : "Request a correction"}
        </Button>
      )}
      {correcting && <CorrectionModal dispatch={d} isOwner={user?.role === "OWNER"} open onClose={() => setCorrecting(false)} />}

      <Card className="space-y-3 p-5">
        <h2 className="font-display text-lg font-bold">History</h2>
        {history.data ? <History entries={history.data.entries} names={history.data.products} /> : <Skeleton className="h-20 rounded-md" />}
      </Card>

      <ConfirmDialog
        open={confirm === "reconcile"}
        tone="primary"
        title="Reconcile this dispatch?"
        message={`This records the sale of ${formatNaira(expected)} and the ${formatNaira(collected)} collected${credit > 0 ? `, with ${formatNaira(credit)} on credit` : ""}. You will not be able to change the numbers afterwards.`}
        confirmLabel="Reconcile"
        loading={saving}
        onConfirm={() => run("reconcile")}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === "cancel"}
        title="Cancel this load-out?"
        message="Everything still on the vehicle goes back into the warehouse stock, and the dispatch is closed."
        confirmLabel="Cancel load-out"
        loading={saving}
        onConfirm={() => run("cancel")}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
