"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { ArrowLeft, Camera, Plus, X } from "lucide-react";
import { intakeApi, EXPENSE_CATEGORIES, EXPENSE_LABELS, LEDGER_SIZES, type LedgerCheck, type LedgerSize, type Prices } from "@/lib/api/intake.api";
import { useAuth } from "@/hooks/useAuth";
import { formatNaira } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import { prepareImage, type PreparedImage } from "@/lib/image";
import { categoriesFor, count, emptyExpense, emptyLine, savingBlockedFor, toEdit, toPage, type EditExpense, type EditLine, type EditPage } from "@/lib/ledgerPage";
import { CreditLines, creditTotal, toCredits, type CreditDraft } from "@/components/dispatch/CreditLines";
import { Alert, Button, Card, Field, IconButton, Input, PageHeader, Select, Spinner, useToast } from "@/components/ui";

type Step = "pick" | "reading" | "review";

const today = () => format(new Date(), "yyyy-MM-dd");

export function LedgerIntake() {
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>("pick");
  const [error, setError] = useState("");
  const [image, setImage] = useState<PreparedImage | null>(null);
  const [page, setPage] = useState<EditPage | null>(null);
  const [check, setCheck] = useState<LedgerCheck | null>(null);
  const [prices, setPrices] = useState<Prices>({});
  const [checking, setChecking] = useState(false);

  const [rep, setRep] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [area, setArea] = useState("");
  const [cash, setCash] = useState("");
  const [transfer, setTransfer] = useState("");
  const [creditLines, setCreditLines] = useState<CreditDraft[]>([]);
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  // One id per page being saved, so a double tap or a retry after a bad connection records the day once
  const [clientId, setClientId] = useState(() => crypto.randomUUID());

  const choose = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    setStep("reading");
    try {
      const prepared = await prepareImage(file);
      setImage(prepared);
      const r = await intakeApi.read({ mimeType: prepared.mimeType, imageBase64: prepared.imageBase64 });
      setPage(toEdit(r.extraction));
      setCheck(r.check);
      setPrices(r.prices);
      setAck(false);
      setStep("review");
    } catch (err) {
      setError(err instanceof Error && !("response" in err) ? err.message : getApiError(err));
      setStep("pick");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  // Re-check whenever a person changes the page, so the flags and totals always match what is on screen
  const lastPage = useRef<EditPage | null>(null);
  useEffect(() => {
    if (!page || step !== "review") return;
    if (lastPage.current === null) {
      lastPage.current = page; // the first look came with the read
      return;
    }
    setChecking(true);
    const ctl = new AbortController();
    const t = setTimeout(() => {
      intakeApi
        .check(toPage(page), ctl.signal)
        .then((r) => {
          setCheck(r.check);
          setPrices(r.prices);
          setChecking(false);
        })
        .catch((err) => {
          if (ctl.signal.aborted) return;
          setError(getApiError(err));
          setChecking(false);
        });
    }, 500);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [page, step]);

  const edit = (fn: (p: EditPage) => EditPage) => {
    setPage((p) => (p ? fn(p) : p));
    setAck(false);
  };
  const setLine = (i: number, patch: Partial<EditLine>) =>
    edit((p) => ({ ...p, lines: p.lines.map((l, k) => (k === i ? { ...l, ...patch, unclear: false } : l)) })); // a person has looked at this row
  const setExpense = (i: number, patch: Partial<EditExpense>) =>
    edit((p) => ({ ...p, expenses: p.expenses.map((x, k) => (k === i ? { ...x, ...patch, unclear: false } : x)) }));

  const blockedFor = page ? savingBlockedFor(user?.role, page.date, today()) : null;
  const flags = check?.flags ?? [];
  const blocking = check?.blocking ?? [];
  const soft = flags.filter((f) => !blocking.includes(f));
  // Customers are the owner's and manager's to handle, so credit is theirs too
  const canGiveCredit = user?.role === "OWNER" || user?.role === "MANAGER";
  const credited = creditTotal(creditLines);
  const overCredit = canGiveCredit && credited > (check?.sales ?? 0);
  const incompleteCredit = creditLines.some((l) => (l.customerId === "") !== (Number(l.amount.replace(/,/g, "")) <= 0 || Number.isNaN(Number(l.amount.replace(/,/g, "")))));
  const canSave = !!page && !!check && !checking && !busy && !blockedFor && !overCredit && !incompleteCredit && rep.trim().length >= 2 && page.lines.length > 0 && blocking.length === 0 && (soft.length === 0 || ack);

  const save = async () => {
    if (!page || !canSave) return;
    setBusy(true);
    setError("");
    try {
      const r = await intakeApi.save({
        page: toPage(page),
        clientId,
        repName: rep.trim(),
        vehicle: vehicle.trim() || undefined,
        area: area.trim() || undefined,
        cashCollected: cash.trim() ? count(cash) : undefined,
        transferCollected: transfer.trim() ? count(transfer) : undefined,
        credits: canGiveCredit && credited > 0 ? toCredits(creditLines) : undefined,
        expenseCategories: categoriesFor(page),
        acknowledgeFlags: ack,
      });
      toast.success(r.alreadySaved ? "This page was already saved" : `${r.dispatch.number} saved`);
      router.push(`/dashboard/dispatch/${r.dispatch.id}`);
    } catch (err) {
      setError(getApiError(err));
      // The server answered, so nothing was kept (a failed save is undone): the next try needs a fresh id. No answer: keep it, the retry is safe.
      if (typeof err === "object" && err && "response" in err && (err as { response?: unknown }).response) setClientId(crypto.randomUUID());
      setBusy(false);
    }
  };

  const unusedSizes = useMemo(() => (page ? LEDGER_SIZES.filter((s) => !page.lines.some((l) => l.size === s)) : []), [page]);
  const priceFor = (s: LedgerSize) => prices[s];

  return (
    <div className="space-y-5">
      <Link href="/dashboard/dispatch" className="inline-flex min-h-11 items-center gap-1 text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Dispatch
      </Link>
      <PageHeader title="From a ledger photo" description="Take a photo of one page. The app reads it, works out the sums, and you check it before anything is saved." />

      {error && <Alert tone="danger">{error}</Alert>}

      {step !== "review" && (
        <Card className="space-y-4 p-5">
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="sr-only" id="ledger-photo" onChange={(e) => choose(e.target.files?.[0])} />
          {step === "reading" ? (
            <div className="flex items-center gap-3 py-6" role="status">
              <Spinner />
              <div>
                <p className="font-semibold">Reading the page…</p>
                <p className="text-sm text-muted-foreground">This can take up to a minute. Keep this screen open.</p>
              </div>
            </div>
          ) : (
            <>
              <Button size="lg" block onClick={() => fileRef.current?.click()}>
                <Camera /> Take or choose a photo
              </Button>
              <p className="text-sm text-muted-foreground">One page per photo, flat and well lit, with the whole page in the picture.</p>
            </>
          )}
        </Card>
      )}

      {step === "review" && page && (
        <>
          {image && (
            <details className="rounded-lg border border-border bg-surface p-3">
              <summary className="min-h-11 cursor-pointer py-2 font-semibold">The photo</summary>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.previewUrl} alt="The ledger page that was read" className="mt-2 max-h-[70vh] w-full rounded-md object-contain" />
            </details>
          )}

          <Card className="space-y-4 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Date on the page" required hint={page.dateUncertain ? "The date may be misread. Check it against the photo." : undefined}>
                <Input type="date" value={page.date} max={today()} onChange={(e) => edit((p) => ({ ...p, date: e.target.value, dateUncertain: false }))} required />
              </Field>
              <Field label="Rep or driver" required hint="The page does not say who it was">
                <Input value={rep} onChange={(e) => setRep(e.target.value)} placeholder="Emeka" minLength={2} maxLength={60} required />
              </Field>
              <Field label="Vehicle">
                <Input value={vehicle} onChange={(e) => setVehicle(e.target.value)} maxLength={40} />
              </Field>
              <Field label="Area or route">
                <Input value={area} onChange={(e) => setArea(e.target.value)} maxLength={60} />
              </Field>
            </div>
          </Card>

          <section className="space-y-3" aria-label="Loaded and returned">
            <h2 className="font-display text-lg font-bold">Loaded and returned</h2>
            {page.lines.length === 0 && <Alert tone="warning">No rows were found on the page. Add the sizes that went out.</Alert>}
            {page.lines.map((l, i) => {
              const price = priceFor(l.size);
              const sold = check?.packsSold[l.size];
              return (
                <Card key={`${l.size}-${i}`} className={`space-y-3 p-4 ${l.unclear ? "border-warning" : ""}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-lg font-bold">{l.size}</p>
                      {l.rawText && <p className="text-sm text-muted-foreground">Written: “{l.rawText}”</p>}
                      {!price && <p className="text-sm text-danger">No product named “{l.size}” in your stock.</p>}
                      {price && <p className="text-sm text-muted-foreground">{price.packsPerCarton} per carton · {formatNaira(price.packPrice)} each</p>}
                    </div>
                    <IconButton aria-label={`Remove ${l.size} row`} onClick={() => edit((p) => ({ ...p, lines: p.lines.filter((_, k) => k !== i) }))}>
                      <X />
                    </IconButton>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <Field label="Loaded cartons"><Input inputMode="numeric" value={l.loadedCartons} onChange={(e) => setLine(i, { loadedCartons: e.target.value })} /></Field>
                    <Field label="Loaded loose packs"><Input inputMode="numeric" value={l.loadedLoose} onChange={(e) => setLine(i, { loadedLoose: e.target.value })} /></Field>
                    <Field label="Returned cartons"><Input inputMode="numeric" value={l.returnedCartons} onChange={(e) => setLine(i, { returnedCartons: e.target.value })} /></Field>
                    <Field label="Returned loose packs"><Input inputMode="numeric" value={l.returnedLoose} onChange={(e) => setLine(i, { returnedLoose: e.target.value })} /></Field>
                  </div>
                  {sold !== undefined && <p className="text-sm text-muted-foreground">Sold: {sold} packs</p>}
                </Card>
              );
            })}
            {unusedSizes.length > 0 && (
              <div className="max-w-xs">
                <Select aria-label="Add a size" value="" onChange={(e) => e.target.value && edit((p) => ({ ...p, lines: [...p.lines, emptyLine(e.target.value as LedgerSize)] }))}>
                  <option value="">+ Add a size</option>
                  {unusedSizes.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              </div>
            )}
          </section>

          <section className="space-y-3" aria-label="Expenses">
            <h2 className="font-display text-lg font-bold">Expenses paid</h2>
            {page.expenses.map((x, i) => (
              <Card key={i} className={`grid gap-3 p-4 sm:grid-cols-[1fr_9rem_10rem_auto] sm:items-end ${x.unclear ? "border-warning" : ""}`}>
                <Field label="What for" required><Input value={x.item} onChange={(e) => setExpense(i, { item: e.target.value })} maxLength={80} placeholder="Fuel" /></Field>
                <Field label="Amount (₦)"><Input inputMode="numeric" value={x.amount} onChange={(e) => setExpense(i, { amount: e.target.value })} /></Field>
                <Field label="Type">
                  <Select value={x.category} onChange={(e) => setExpense(i, { category: e.target.value as EditExpense["category"] })}>
                    <option value="">Work it out</option>
                    {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{EXPENSE_LABELS[c]}</option>)}
                  </Select>
                </Field>
                <IconButton aria-label={`Remove expense ${x.item || i + 1}`} onClick={() => edit((p) => ({ ...p, expenses: p.expenses.filter((_, k) => k !== i) }))}><X /></IconButton>
              </Card>
            ))}
            <Button variant="secondary" onClick={() => edit((p) => ({ ...p, expenses: [...p.expenses, emptyExpense()] }))}><Plus /> Add an expense</Button>
          </section>

          <Card className="space-y-3 p-5" aria-live="polite">
            <h2 className="font-display text-lg font-bold">The day</h2>
            <dl className="grid grid-cols-3 gap-3 text-center">
              <div><dt className="text-sm text-muted-foreground">Sales</dt><dd className="text-lg font-bold">{formatNaira(check?.sales ?? 0)}</dd></div>
              <div><dt className="text-sm text-muted-foreground">Expenses</dt><dd className="text-lg font-bold">{formatNaira(check?.expenses ?? 0)}</dd></div>
              <div><dt className="text-sm text-muted-foreground">Left</dt><dd className="text-lg font-bold">{formatNaira(check?.net ?? 0)}</dd></div>
            </dl>
            {checking && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Spinner /> Checking…</p>}
            <details className="rounded-md bg-surface-2 p-3">
              <summary className="min-h-11 cursor-pointer py-2 font-semibold">Money collected (optional)</summary>
              <p className="mb-3 text-sm text-muted-foreground">Leave blank if everything sold, less any credit below, was collected in cash. If less came in, the difference stays on the day as a shortfall.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Cash (₦)"><Input inputMode="numeric" value={cash} onChange={(e) => setCash(e.target.value)} /></Field>
                <Field label="Transfer (₦)"><Input inputMode="numeric" value={transfer} onChange={(e) => setTransfer(e.target.value)} /></Field>
              </div>
            </details>
            {canGiveCredit && (
              <details className="rounded-md bg-surface-2 p-3" open={creditLines.length > 0}>
                <summary className="min-h-11 cursor-pointer py-2 font-semibold">Given on credit (optional)</summary>
                <p className="mb-3 text-sm text-muted-foreground">Goods left with a customer to pay later. Choose the customer, or add a new one.</p>
                <CreditLines lines={creditLines} onChange={setCreditLines} />
                {overCredit && <p className="mt-3 text-sm text-danger" role="alert">{formatNaira(credited)} on credit is more than the {formatNaira(check?.sales ?? 0)} sold.</p>}
                {incompleteCredit && <p className="mt-3 text-sm text-danger" role="alert">Each credit needs a customer and an amount.</p>}
              </details>
            )}
          </Card>

          {blocking.length > 0 && (
            <Alert tone="danger" title="Fix these before saving">
              <ul className="list-disc pl-5">{blocking.map((f) => <li key={f}>{f}</li>)}</ul>
            </Alert>
          )}
          {soft.length > 0 && (
            <Alert tone="warning" title="Look at these">
              <ul className="list-disc pl-5">{soft.map((f) => <li key={f}>{f}</li>)}</ul>
              <label className="mt-3 flex min-h-11 items-start gap-3">
                <input type="checkbox" className="mt-1 size-5" checked={ack} onChange={(e) => setAck(e.target.checked)} />
                <span className="font-semibold">I have checked these against the photo</span>
              </label>
            </Alert>
          )}
          {blockedFor && <Alert tone="info">{blockedFor}</Alert>}

          <div className="flex flex-wrap gap-3">
            <Button size="lg" onClick={save} disabled={!canSave} loading={busy}>Save this day</Button>
            <Button size="lg" variant="secondary" disabled={busy} onClick={() => { setStep("pick"); setPage(null); setCheck(null); lastPage.current = null; setError(""); setClientId(crypto.randomUUID()); }}>
              Start again
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
