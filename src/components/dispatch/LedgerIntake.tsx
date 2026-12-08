"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Camera, Plus, X } from "lucide-react";
import { intakeApi, EXPENSE_CATEGORIES, EXPENSE_LABELS, LEDGER_SIZES, type LedgerCheck, type LedgerSize, type Prices, type ReadResult } from "@/lib/api/intake.api";
import { customerApi } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { formatNaira } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import { prepareImage, type PreparedImage } from "@/lib/image";
import { aliasesFor, categoriesFor, count, emptyExpense, emptyLine, entryMoneyProblems, incompleteEntries, incompletePayments, savingBlockedFor, toEdit, toEntries, toPage, type EditExpense, type EditLine, type EditPage } from "@/lib/ledgerPage";
import { EntryRows, PaymentRows, emptyEntry, emptyPayment } from "@/components/dispatch/EntriesReview";
import { CUSTOMERS_KEY } from "@/components/customers/CustomerPicker";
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
  const [photos, setPhotos] = useState<PreparedImage[]>([]);
  const [readId, setReadId] = useState<string | undefined>();
  const [productIds, setProductIds] = useState<ReadResult["productIds"]>({});
  const [notes, setNotes] = useState<string[]>([]);
  const [page, setPage] = useState<EditPage | null>(null);
  const [check, setCheck] = useState<LedgerCheck | null>(null);
  const [prices, setPrices] = useState<Prices>({});
  const [checking, setChecking] = useState(false);

  const [rep, setRep] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [area, setArea] = useState("");
  const [cash, setCash] = useState("");
  const [transfer, setTransfer] = useState("");
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  // One id per page being saved, so a double tap or a retry after a bad connection records the day once
  const [clientId, setClientId] = useState(() => crypto.randomUUID());

  const addPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError("");
    try {
      const room = 3 - photos.length;
      const prepared = await Promise.all([...files].slice(0, room).map((f) => prepareImage(f)));
      setPhotos((p) => [...p, ...prepared]);
    } catch (err) {
      setError(err instanceof Error ? err.message : getApiError(err));
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const read = async () => {
    setError("");
    setStep("reading");
    try {
      const r = await intakeApi.read(photos.map((p) => ({ mimeType: p.mimeType, imageBase64: p.imageBase64 })));
      setPage(toEdit(r.extraction, r.matches));
      setCheck(r.check);
      setPrices(r.prices);
      setProductIds(r.productIds);
      setReadId(r.readId);
      setNotes(r.notes ?? []);
      lastPage.current = null;
      setAck(false);
      setStep("review");
    } catch (err) {
      setError(err instanceof Error && !("response" in err) ? err.message : getApiError(err));
      setStep("pick");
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
  // Customers are the owner's and manager's to handle; payments written beside old credit are the owner's
  const canHandleCustomers = user?.role === "OWNER" || user?.role === "MANAGER";
  const isOwner = user?.role === "OWNER";
  const { data: customers } = useQuery({ queryKey: CUSTOMERS_KEY, queryFn: () => customerApi.list(), enabled: canHandleCustomers });
  const nameOf = (id: string) => customers?.find((c) => c.id === id)?.name;
  const unsettled = canHandleCustomers && page ? incompleteEntries(page).length : 0;
  const unsettledPay = isOwner && page ? incompletePayments(page).length : 0;
  const moneyProblems = canHandleCustomers && check ? entryMoneyProblems(check.named, check.sales, { cash, transfer }) : [];
  const canSave = !!page && !!check && !checking && !busy && !blockedFor && unsettled === 0 && unsettledPay === 0 && moneyProblems.length === 0 && rep.trim().length >= 2 && page.lines.length > 0 && blocking.length === 0 && (soft.length === 0 || ack);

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
        entries: canHandleCustomers && page.entries.length > 0 ? toEntries(page, prices, productIds) : undefined,
        aliases: canHandleCustomers ? aliasesFor(page, nameOf) : undefined,
        laterPayments: isOwner && page.laterPayments.length > 0 ? page.laterPayments.map((p) => ({ customerId: p.customerId, amount: count(p.amount), date: p.date, method: p.method })) : undefined,
        readId,
        expenseCategories: categoriesFor(page),
        acknowledgeFlags: ack,
      });
      toast.success(r.alreadySaved ? "This page was already saved" : `${r.dispatch.number} saved`);
      for (const w of r.warnings ?? []) toast.error(w);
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
          <input ref={fileRef} type="file" accept="image/*" multiple className="sr-only" id="ledger-photo" onChange={(e) => addPhotos(e.target.files)} />
          {step === "reading" ? (
            <div className="flex items-center gap-3 py-6" role="status">
              <Spinner />
              <div>
                <p className="font-semibold">Reading the page…</p>
                <p className="text-sm text-muted-foreground">This can take up to two minutes. Keep this screen open.</p>
              </div>
            </div>
          ) : (
            <>
              {photos.length > 0 && (
                <ul className="grid grid-cols-3 gap-2">
                  {photos.map((p, i) => (
                    <li key={p.previewUrl} className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.previewUrl} alt={`Photo ${i + 1} of the page`} className="h-32 w-full rounded-md object-cover" />
                      <IconButton aria-label={`Remove photo ${i + 1}`} className="absolute right-1 top-1" onClick={() => setPhotos((x) => x.filter((_, k) => k !== i))}><X /></IconButton>
                    </li>
                  ))}
                </ul>
              )}
              {photos.length < 3 && (
                <Button size="lg" block variant={photos.length > 0 ? "secondary" : "primary"} onClick={() => fileRef.current?.click()}>
                  <Camera /> {photos.length > 0 ? "Add another photo of this day" : "Take or choose a photo"}
                </Button>
              )}
              {photos.length > 0 && <Button size="lg" block onClick={read}>Read {photos.length === 1 ? "the page" : `the ${photos.length} photos`}</Button>}
              <p className="text-sm text-muted-foreground">Flat and well lit, with the whole page in the picture. If one day runs over more than one page, add up to 3 photos and they are read together.</p>
            </>
          )}
        </Card>
      )}

      {step === "review" && page && (
        <>
          {photos.length > 0 && (
            <details className="rounded-lg border border-border bg-surface p-3">
              <summary className="min-h-11 cursor-pointer py-2 font-semibold">{photos.length === 1 ? "The photo" : `The ${photos.length} photos`}</summary>
              {photos.map((p, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={p.previewUrl} src={p.previewUrl} alt={`Photo ${i + 1} of the ledger page that was read`} className="mt-2 max-h-[70vh] w-full rounded-md object-contain" />
              ))}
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

          {notes.length > 0 && (
            <Alert tone="warning" title="Corrected while reading">
              <ul className="list-disc pl-5">{notes.map((n) => <li key={n}>{n}</li>)}</ul>
            </Alert>
          )}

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
                  {sold !== undefined && (
                    <p className="text-sm text-muted-foreground">
                      Sold: {sold} packs
                      {l.soldWritten && <> · the page&apos;s Sold column says {l.soldWritten.cartons ? `${l.soldWritten.cartons} cartons` : ""}{l.soldWritten.loosePacks ? ` ${l.soldWritten.loosePacks} loose packs` : ""}</>}
                    </p>
                  )}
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

          {canHandleCustomers && (
            <section className="space-y-3" aria-label="Customers">
              <h2 className="font-display text-lg font-bold">Customers</h2>
              <p className="text-sm text-muted-foreground">Who bought and how they paid. Settle who each name is; a new name can be added on the spot.</p>
              <EntryRows entries={page.entries} onChange={(entries) => edit((p) => ({ ...p, entries }))} />
              <Button variant="secondary" onClick={() => edit((p) => ({ ...p, entries: [...p.entries, emptyEntry(crypto.randomUUID())] }))}><Plus /> Add a customer</Button>
              {unsettled > 0 && <p className="text-sm text-danger" role="alert">{unsettled} customer line{unsettled === 1 ? "" : "s"} still need a customer and an amount.</p>}
              {moneyProblems.map((m) => <p key={m} className="text-sm text-danger" role="alert">{m}</p>)}
            </section>
          )}

          {isOwner && (page.laterPayments.length > 0 || page.entries.length > 0) && (
            <section className="space-y-3" aria-label="Payments on earlier credit">
              <h2 className="font-display text-lg font-bold">Payments on earlier credit</h2>
              <p className="text-sm text-muted-foreground">Money a customer paid beside an older credit. It is recorded on the day it was paid, not on this page&apos;s day.</p>
              <PaymentRows payments={page.laterPayments} today={today()} onChange={(laterPayments) => edit((p) => ({ ...p, laterPayments }))} />
              <Button variant="secondary" onClick={() => edit((p) => ({ ...p, laterPayments: [...p.laterPayments, emptyPayment(crypto.randomUUID())] }))}><Plus /> Add a payment</Button>
              {unsettledPay > 0 && <p className="text-sm text-danger" role="alert">{unsettledPay} payment{unsettledPay === 1 ? "" : "s"} still need a customer, an amount and a date.</p>}
            </section>
          )}

          {(page.cash !== null || page.totalCash !== null || page.bankDeposits.length > 0 || page.officeItems.length > 0) && (
            <Alert tone="info" title="Also written on the page">
              <ul className="list-disc pl-5">
                {page.cash !== null && <li>Cash {formatNaira(page.cash)}{!cash.trim() && <> · <button type="button" className="underline" onClick={() => setCash(String(page.cash))}>use as cash collected</button></>}</li>}
                {page.totalCash !== null && <li>Total cash {formatNaira(page.totalCash)}</li>}
                {page.bankDeposits.map((d, i) => <li key={i}>{d.label || "Bank"}: {formatNaira(d.amount)} paid into the bank</li>)}
                {page.officeItems.map((o, i) => <li key={i}>Office: {o.size} {o.cartons ? `${o.cartons} ctn` : ""} {o.loosePacks ? `${o.loosePacks} pcs` : ""}{o.amount ? ` · ${formatNaira(o.amount)}` : ""}</li>)}
              </ul>
              <p className="mt-2 text-sm">These are shown for you to check. They are not saved with the day.</p>
            </Alert>
          )}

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
              <p className="mb-3 text-sm text-muted-foreground">Leave blank if everything sold, less any credit above, was collected in cash. If less came in, the difference stays on the day as a shortfall.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Cash (₦)"><Input inputMode="numeric" value={cash} onChange={(e) => setCash(e.target.value)} /></Field>
                <Field label="Transfer (₦)"><Input inputMode="numeric" value={transfer} onChange={(e) => setTransfer(e.target.value)} /></Field>
              </div>
            </details>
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
            <Button size="lg" variant="secondary" disabled={busy} onClick={() => { setStep("pick"); setPage(null); setCheck(null); setPhotos([]); setReadId(undefined); lastPage.current = null; setError(""); setClientId(crypto.randomUUID()); }}>
              Start again
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
