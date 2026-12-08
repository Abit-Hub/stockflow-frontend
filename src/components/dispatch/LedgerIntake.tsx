"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Camera, Check, ChevronDown, Pencil, Plus, X } from "lucide-react";
import { intakeApi, EXPENSE_CATEGORIES, EXPENSE_LABELS, LEDGER_SIZES, type LedgerCheck, type LedgerSize, type Prices, type ReadResult } from "@/lib/api/intake.api";
import { customerApi } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { formatNaira } from "@/lib/format";
import { cn, getApiError } from "@/lib/utils";
import { prepareImage, type PreparedImage } from "@/lib/image";
import {
  aliasesFor, categoriesFor, count, emptyExpense, emptyLine, entryMoneyProblems, incompleteEntries, incompletePayments, rememberRep, rememberedRep, rowNeedsLook,
  savingBlockedFor, toEdit, toEntries, toPage, unsettledFirst, type EditExpense, type EditLine, type EditPage,
} from "@/lib/ledgerPage";
import { EntryRows, PaymentRows, emptyEntry, emptyPayment } from "@/components/dispatch/EntriesReview";
import { CUSTOMERS_KEY } from "@/components/customers/CustomerPicker";
import { Alert, Button, Card, Field, IconButton, Input, PageHeader, Select, Spinner, useToast } from "@/components/ui";

type Stage = "photos" | "reading" | "sums" | "customers" | "finish" | "saved";
const STEPS: { id: Stage; label: string }[] = [
  { id: "photos", label: "Photos" },
  { id: "sums", label: "Sums" },
  { id: "customers", label: "Customers" },
  { id: "finish", label: "Save" },
];

const today = () => format(new Date(), "yyyy-MM-dd");

function Steps({ stage }: { stage: Stage }) {
  const at = stage === "reading" ? 0 : STEPS.findIndex((s) => s.id === stage);
  return (
    <ol className="flex gap-1.5" aria-label="Steps">
      {STEPS.map((s, i) => (
        <li key={s.id} aria-current={i === at ? "step" : undefined} className={cn("flex-1 rounded-md px-2 py-1.5 text-center text-sm font-semibold", i === at ? "bg-primary text-primary-foreground" : i < at ? "bg-primary-soft text-primary-soft-foreground" : "bg-surface-2 text-muted-foreground")}>
          {i + 1}. {s.label}
        </li>
      ))}
    </ol>
  );
}

export function LedgerIntake() {
  const toast = useToast();
  const { user } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);

  const [stage, setStage] = useState<Stage>("photos");
  const [error, setError] = useState("");
  const [photos, setPhotos] = useState<PreparedImage[]>([]);
  const [readId, setReadId] = useState<string | undefined>();
  const [productIds, setProductIds] = useState<ReadResult["productIds"]>({});
  const [notes, setNotes] = useState<string[]>([]);
  const [page, setPage] = useState<EditPage | null>(null);
  const [check, setCheck] = useState<LedgerCheck | null>(null);
  const [prices, setPrices] = useState<Prices>({});
  const [checking, setChecking] = useState(false);
  // Rows a person has opened to edit; rows the reader was unsure of start open, the rest are one line
  const [opened, setOpened] = useState<Set<number>>(new Set());
  const [moreDetails, setMoreDetails] = useState(false);

  const [rep, setRep] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [area, setArea] = useState("");
  const [cash, setCash] = useState("");
  const [transfer, setTransfer] = useState("");
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<{ id: string; number: string } | null>(null);
  // One id per page being saved, so a double tap or a retry after a bad connection records the day once
  const [clientId, setClientId] = useState(() => crypto.randomUUID());

  useEffect(() => setRep(rememberedRep()), []);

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
    setStage("reading");
    try {
      const r = await intakeApi.read(photos.map((p) => ({ mimeType: p.mimeType, imageBase64: p.imageBase64 })));
      const edit = toEdit(r.extraction, r.matches);
      setPage(edit);
      setCheck(r.check);
      setPrices(r.prices);
      setProductIds(r.productIds);
      setReadId(r.readId);
      setNotes(r.notes ?? []);
      setOpened(new Set(edit.lines.flatMap((l, i) => (rowNeedsLook(l, r.check.flags, !!r.prices[l.size]) ? [i] : []))));
      lastPage.current = null;
      setAck(false);
      setStage("sums");
    } catch (err) {
      setError(err instanceof Error && !("response" in err) ? err.message : getApiError(err));
      setStage("photos");
    }
  };

  // Re-check whenever a person changes the page, so the flags and totals always match what is on screen
  const lastPage = useRef<EditPage | null>(null);
  const reviewing = stage === "sums" || stage === "customers" || stage === "finish";
  useEffect(() => {
    if (!page || !reviewing) return;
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
  }, [page, reviewing]);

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
  // Whoever deals with customers names them; payments written beside old credit are the owner's
  const isOwner = user?.role === "OWNER";
  const { data: customers } = useQuery({ queryKey: CUSTOMERS_KEY, queryFn: () => customerApi.list(), enabled: !!user });
  const nameOf = (id: string) => customers?.find((c) => c.id === id)?.name;
  const unsettled = page ? incompleteEntries(page).length : 0;
  const unsettledPay = isOwner && page ? incompletePayments(page).length : 0;
  const moneyProblems = check ? entryMoneyProblems(check.named, check.sales, { cash, transfer }) : [];
  const sumsReady = !!page && page.date !== "" && rep.trim().length >= 2 && page.lines.length > 0 && blocking.length === 0;
  const canSave = !!page && !!check && !checking && !busy && !blockedFor && unsettled === 0 && unsettledPay === 0 && moneyProblems.length === 0 && sumsReady && (soft.length === 0 || ack);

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
        entries: page.entries.length > 0 ? toEntries(page, prices, productIds) : undefined,
        aliases: aliasesFor(page, nameOf),
        laterPayments: isOwner && page.laterPayments.length > 0 ? page.laterPayments.map((p) => ({ customerId: p.customerId, amount: count(p.amount), date: p.date, method: p.method })) : undefined,
        readId,
        expenseCategories: categoriesFor(page),
        acknowledgeFlags: ack,
      });
      rememberRep(rep.trim());
      toast.success(r.alreadySaved ? "This page was already saved" : `${r.dispatch.number} saved`);
      for (const w of r.warnings ?? []) toast.error(w);
      setSaved({ id: r.dispatch.id, number: r.dispatch.number });
      setStage("saved");
    } catch (err) {
      setError(getApiError(err));
      // The server answered, so nothing was kept (a failed save is undone): the next try needs a fresh id. No answer: keep it, the retry is safe.
      if (typeof err === "object" && err && "response" in err && (err as { response?: unknown }).response) setClientId(crypto.randomUUID());
    } finally {
      setBusy(false);
    }
  };

  /** Back to the start for the next page, keeping who the rep is. */
  const nextPage = () => {
    setStage("photos");
    setPage(null);
    setCheck(null);
    setPhotos([]);
    setReadId(undefined);
    setNotes([]);
    setOpened(new Set());
    setCash("");
    setTransfer("");
    setVehicle("");
    setArea("");
    setAck(false);
    setSaved(null);
    setError("");
    lastPage.current = null;
    setClientId(crypto.randomUUID());
  };

  const unusedSizes = useMemo(() => (page ? LEDGER_SIZES.filter((s) => !page.lines.some((l) => l.size === s)) : []), [page]);
  const toggle = (i: number) => setOpened((o) => { const n = new Set(o); if (n.has(i)) n.delete(i); else n.add(i); return n; });

  const goCustomers = () => { setError(""); setStage("customers"); };
  const goFinish = () => { setError(""); setStage("finish"); };

  return (
    <div className="space-y-4">
      <Link href="/dashboard/dispatch" className="inline-flex min-h-11 items-center gap-1 text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Day sheet
      </Link>
      <PageHeader title="From a ledger photo" description="Take a photo of the page. The app reads it and works out the sums. You check it before anything is saved." />
      {stage !== "saved" && <Steps stage={stage} />}

      {error && <Alert tone="danger">{error}</Alert>}

      {(stage === "photos" || stage === "reading") && (
        <Card className="space-y-4 p-5">
          <input ref={fileRef} type="file" accept="image/*" multiple className="sr-only" id="ledger-photo" onChange={(e) => addPhotos(e.target.files)} />
          {stage === "reading" ? (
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
              <p className="text-sm text-muted-foreground">Flat and well lit, with the whole page in the picture. If one day runs over more than one page, add up to 3 photos.</p>
            </>
          )}
        </Card>
      )}

      {stage === "saved" && saved && (
        <Card className="space-y-4 p-5">
          <p className="flex items-center gap-2 text-lg font-bold"><Check className="size-5 text-success" aria-hidden /> {saved.number} saved</p>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" onClick={nextPage}><Camera /> Next page</Button>
            <Link href={`/dashboard/dispatch/${saved.id}`} className="inline-flex min-h-12 items-center rounded-md border border-border px-4 font-semibold hover:bg-surface-2">Open this day</Link>
          </div>
        </Card>
      )}

      {reviewing && page && (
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

          {stage === "sums" && (
            <>
              <Card className="space-y-4 p-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Date on the page" required hint={page.dateUncertain ? "The date may be misread. Check it against the photo." : undefined}>
                    <Input type="date" value={page.date} max={today()} onChange={(e) => edit((p) => ({ ...p, date: e.target.value, dateUncertain: false }))} required />
                  </Field>
                  <Field label="Rep" required hint={rep ? undefined : "The page does not say who it was"}>
                    <Input value={rep} onChange={(e) => setRep(e.target.value)} placeholder="Emeka" minLength={2} maxLength={60} required />
                  </Field>
                </div>
                <button type="button" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary" aria-expanded={moreDetails} onClick={() => setMoreDetails((v) => !v)}>
                  <ChevronDown className={cn("size-4 transition-transform", moreDetails && "rotate-180")} aria-hidden /> Vehicle and area
                </button>
                {moreDetails && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Vehicle"><Input value={vehicle} onChange={(e) => setVehicle(e.target.value)} maxLength={40} /></Field>
                    <Field label="Area or route"><Input value={area} onChange={(e) => setArea(e.target.value)} maxLength={60} /></Field>
                  </div>
                )}
              </Card>

              {notes.length > 0 && (
                <Alert tone="warning" title="Corrected while reading">
                  <ul className="list-disc pl-5">{notes.map((n) => <li key={n}>{n}</li>)}</ul>
                </Alert>
              )}
              {blocking.length > 0 && (
                <Alert tone="danger" title="Fix these to go on">
                  <ul className="list-disc pl-5">{blocking.map((f) => <li key={f}>{f}</li>)}</ul>
                </Alert>
              )}

              <section className="space-y-2" aria-label="Loaded and returned">
                <h2 className="font-display text-lg font-bold">What went out and came back</h2>
                {page.lines.length === 0 && <Alert tone="warning">No rows were found on the page. Add the sizes that went out.</Alert>}
                {page.lines.map((l, i) => {
                  const price = prices[l.size];
                  const sold = check?.packsSold[l.size];
                  const open = opened.has(i);
                  const loadedText = [l.loadedCartons && `${l.loadedCartons} ctn`, l.loadedLoose && `${l.loadedLoose} pcs`].filter(Boolean).join(" ") || "0";
                  const returnedText = [l.returnedCartons && `${l.returnedCartons} ctn`, l.returnedLoose && `${l.returnedLoose} pcs`].filter(Boolean).join(" ") || "0";
                  return (
                    <Card key={`${l.size}-${i}`} className={cn("p-3", l.unclear && "border-warning")}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold">{l.size}</p>
                          {!open && <p className="text-sm text-muted-foreground tabular-nums">Out {loadedText} · back {returnedText}{sold !== undefined ? ` · sold ${sold} packs` : ""}</p>}
                          {!price && <p className="text-sm text-danger">No product named “{l.size}” in your stock.</p>}
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <IconButton aria-label={open ? `Close ${l.size} row` : `Edit ${l.size} row`} aria-expanded={open} onClick={() => toggle(i)}>{open ? <ChevronDown className="rotate-180" /> : <Pencil />}</IconButton>
                          <IconButton aria-label={`Remove ${l.size} row`} onClick={() => edit((p) => ({ ...p, lines: p.lines.filter((_, k) => k !== i) }))}><X /></IconButton>
                        </div>
                      </div>
                      {open && (
                        <div className="mt-3 space-y-3">
                          {l.rawText && <p className="text-sm text-muted-foreground">Written: “{l.rawText}”</p>}
                          {price && <p className="text-sm text-muted-foreground">{price.packsPerCarton} per carton · {formatNaira(price.packPrice)} each</p>}
                          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                            <Field label="Out, cartons"><Input inputMode="numeric" value={l.loadedCartons} onChange={(e) => setLine(i, { loadedCartons: e.target.value })} /></Field>
                            <Field label="Out, loose packs"><Input inputMode="numeric" value={l.loadedLoose} onChange={(e) => setLine(i, { loadedLoose: e.target.value })} /></Field>
                            <Field label="Back, cartons"><Input inputMode="numeric" value={l.returnedCartons} onChange={(e) => setLine(i, { returnedCartons: e.target.value })} /></Field>
                            <Field label="Back, loose packs"><Input inputMode="numeric" value={l.returnedLoose} onChange={(e) => setLine(i, { returnedLoose: e.target.value })} /></Field>
                          </div>
                          {sold !== undefined && (
                            <p className="text-sm text-muted-foreground">
                              Sold: {sold} packs
                              {l.soldWritten && <> · the page&apos;s Sold column says {l.soldWritten.cartons ? `${l.soldWritten.cartons} cartons` : ""}{l.soldWritten.loosePacks ? ` ${l.soldWritten.loosePacks} loose packs` : ""}</>}
                            </p>
                          )}
                        </div>
                      )}
                    </Card>
                  );
                })}
                {unusedSizes.length > 0 && (
                  <div className="max-w-xs">
                    <Select aria-label="Add a size" value="" onChange={(e) => { if (!e.target.value) return; const at = page.lines.length; edit((p) => ({ ...p, lines: [...p.lines, emptyLine(e.target.value as LedgerSize)] })); setOpened((o) => new Set(o).add(at)); }}>
                      <option value="">+ Add a size</option>
                      {unusedSizes.map((s) => <option key={s} value={s}>{s}</option>)}
                    </Select>
                  </div>
                )}
              </section>

              <section className="space-y-2" aria-label="Expenses">
                <h2 className="font-display text-lg font-bold">Money spent</h2>
                {page.expenses.map((x, i) => (
                  <Card key={i} className={cn("grid grid-cols-[1fr_8rem_auto] items-end gap-2 p-3 sm:grid-cols-[1fr_9rem_10rem_auto]", x.unclear && "border-warning")}>
                    <Field label="What for" required><Input value={x.item} onChange={(e) => setExpense(i, { item: e.target.value })} maxLength={80} placeholder="Fuel" /></Field>
                    <Field label="Amount (₦)"><Input inputMode="numeric" value={x.amount} onChange={(e) => setExpense(i, { amount: e.target.value })} /></Field>
                    <Field label="Type" className="col-span-2 col-start-1 row-start-2 sm:col-span-1 sm:col-start-auto sm:row-start-auto">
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
            </>
          )}

          {stage === "customers" && (
            <>
              <section className="space-y-3" aria-label="Customers">
                <div>
                  <h2 className="font-display text-lg font-bold">Who bought</h2>
                  <p className="text-sm text-muted-foreground">
                    {page.entries.length === 0 ? "No customers were found on the page." : `${page.entries.filter((e) => !e.crossedOut).length} on the page, ${unsettled === 0 ? "all settled" : `${unsettled} still to settle`}.`} A new name can be added on the spot.
                  </p>
                </div>
                <EntryRows entries={unsettledFirst(page.entries)} onChange={(entries) => edit((p) => ({ ...p, entries }))} />
                <Button variant="secondary" onClick={() => edit((p) => ({ ...p, entries: [...p.entries, emptyEntry(crypto.randomUUID())] }))}><Plus /> Add a customer</Button>
                {unsettled > 0 && <p className="text-sm text-danger" role="alert">{unsettled} line{unsettled === 1 ? "" : "s"} still need a customer and an amount.</p>}
                {moneyProblems.map((m) => <p key={m} className="text-sm text-danger" role="alert">{m}</p>)}
              </section>

              {isOwner && (page.laterPayments.length > 0 || page.entries.length > 0) && (
                <section className="space-y-3" aria-label="Payments on earlier credit">
                  <h2 className="font-display text-lg font-bold">Payments on earlier credit</h2>
                  <p className="text-sm text-muted-foreground">Money a customer paid beside an older credit. It is recorded on the day it was paid, not on this page&apos;s day.</p>
                  <PaymentRows payments={page.laterPayments} today={today()} onChange={(laterPayments) => edit((p) => ({ ...p, laterPayments }))} />
                  <Button variant="secondary" onClick={() => edit((p) => ({ ...p, laterPayments: [...p.laterPayments, emptyPayment(crypto.randomUUID())] }))}><Plus /> Add a payment</Button>
                  {unsettledPay > 0 && <p className="text-sm text-danger" role="alert">{unsettledPay} payment{unsettledPay === 1 ? "" : "s"} still need a customer, an amount and a date.</p>}
                </section>
              )}
            </>
          )}

          {stage === "finish" && (
            <>
              <Card className="space-y-3 p-5" aria-live="polite">
                <h2 className="font-display text-lg font-bold">The day</h2>
                <dl className="grid grid-cols-3 gap-3 text-center">
                  <div><dt className="text-sm text-muted-foreground">Sold</dt><dd className="text-lg font-bold tabular-nums">{formatNaira(check?.sales ?? 0)}</dd></div>
                  <div><dt className="text-sm text-muted-foreground">Spent</dt><dd className="text-lg font-bold tabular-nums">{formatNaira(check?.expenses ?? 0)}</dd></div>
                  <div><dt className="text-sm text-muted-foreground">Left</dt><dd className="text-lg font-bold tabular-nums">{formatNaira(check?.net ?? 0)}</dd></div>
                </dl>
                <p className="text-sm text-muted-foreground">{page.date} · {rep.trim() || "no rep"} · {page.lines.length} size{page.lines.length === 1 ? "" : "s"} · {page.entries.filter((e) => !e.crossedOut).length} customer line{page.entries.filter((e) => !e.crossedOut).length === 1 ? "" : "s"}</p>
                {checking && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Spinner /> Checking…</p>}
                <details className="rounded-md bg-surface-2 p-3">
                  <summary className="min-h-11 cursor-pointer py-2 font-semibold">Money collected (only if it is not simply the sales)</summary>
                  <p className="mb-3 text-sm text-muted-foreground">Leave blank if everything sold, less any credit, was collected in cash. If less came in, the difference stays on the day as a shortfall.</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Cash (₦)"><Input inputMode="numeric" value={cash} onChange={(e) => setCash(e.target.value)} /></Field>
                    <Field label="Transfer and POS (₦)"><Input inputMode="numeric" value={transfer} onChange={(e) => setTransfer(e.target.value)} /></Field>
                  </div>
                </details>
              </Card>

              {(page.cash !== null || page.totalCash !== null || page.bankDeposits.length > 0 || page.officeItems.length > 0) && (
                <Alert tone="info" title="Also written on the page">
                  <ul className="list-disc pl-5">
                    {page.cash !== null && <li>Cash {formatNaira(page.cash)}{!cash.trim() && <> · <button type="button" className="underline" onClick={() => setCash(String(page.cash))}>use as cash collected</button></>}</li>}
                    {page.totalCash !== null && <li>Total cash {formatNaira(page.totalCash)}</li>}
                    {page.bankDeposits.map((d, i) => <li key={i}>{d.label || "Bank"}: {formatNaira(d.amount)} paid into the bank</li>)}
                    {page.officeItems.map((o, i) => <li key={i}>Office: {o.size} {o.cartons ? `${o.cartons} ctn` : ""} {o.loosePacks ? `${o.loosePacks} pcs` : ""}{o.amount ? ` · ${formatNaira(o.amount)}` : ""}</li>)}
                  </ul>
                  <p className="mt-2 text-sm">Shown for you to check. They are not saved with the day.</p>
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
              {(unsettled > 0 || unsettledPay > 0 || moneyProblems.length > 0) && <Alert tone="danger">Go back to Customers: some lines are not settled yet.</Alert>}
            </>
          )}

          {/* Always in reach: the day so far, and the next step */}
          <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 -mx-4 border-t border-border bg-surface px-4 py-3 sm:-mx-6 sm:px-6 lg:bottom-0 lg:-mx-8 lg:px-8">
            <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3">
              <p className="text-sm tabular-nums" aria-live="polite">
                <span className="text-muted-foreground">Sold</span> <strong>{formatNaira(check?.sales ?? 0)}</strong>
                <span className="text-muted-foreground"> · Left</span> <strong>{formatNaira(check?.net ?? 0)}</strong>
                {checking && <span className="text-muted-foreground"> · checking…</span>}
              </p>
              <div className="flex gap-2">
                {stage !== "sums" && <Button variant="secondary" onClick={() => setStage(stage === "finish" ? "customers" : "sums")}>Back</Button>}
                {stage === "sums" && <Button onClick={goCustomers} disabled={!sumsReady || checking}>Next: customers</Button>}
                {stage === "customers" && <Button onClick={goFinish} disabled={unsettled > 0 || unsettledPay > 0 || moneyProblems.length > 0}>Next: save</Button>}
                {stage === "finish" && <Button size="lg" onClick={save} disabled={!canSave} loading={busy}>Save this day</Button>}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
