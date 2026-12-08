"use client";

import Link from "next/link";
import { formatNaira } from "@/lib/format";
import type { DaySheet } from "@/types";
import { Alert, Card } from "@/components/ui";
import { EntryList } from "@/components/dispatch/EntryList";

function Wrap({ bare, children }: { bare?: boolean; children: React.ReactNode }) {
  if (bare) return <div className="space-y-4 px-4 pb-4">{children}</div>;
  return (
    <Card className="space-y-4 p-5">
      <h2 className="font-display text-lg font-bold">By customer</h2>
      {children}
    </Card>
  );
}

/** The day by customer: who paid what and how, what is not named against anyone, and transfers still to check in the bank. */
export function DayEntries({ day, canTick, bare }: { day: DaySheet; canTick: boolean; bare?: boolean }) {
  const t = day.entries;
  const withEntries = day.dispatches.filter((d) => (d.entries?.length ?? 0) > 0);
  if (!t || (withEntries.length === 0 && t.unattributedCash === 0 && t.unattributedTransfer === 0)) return null;

  return (
    <Wrap bare={bare}>
      <dl className="grid grid-cols-2 gap-3 tabular-nums sm:grid-cols-5">
        <div><dt className="text-sm text-muted-foreground">Named cash</dt><dd className="font-semibold">{formatNaira(t.cash)}</dd></div>
        <div><dt className="text-sm text-muted-foreground">Named transfers</dt><dd className="font-semibold">{formatNaira(t.transfer)}</dd></div>
        <div><dt className="text-sm text-muted-foreground">POS</dt><dd className="font-semibold">{formatNaira(t.pos ?? 0)}</dd></div>
        <div><dt className="text-sm text-muted-foreground">On credit</dt><dd className="font-semibold">{formatNaira(t.credit)}</dd></div>
        <div>
          <dt className="text-sm text-muted-foreground">Not named</dt>
          <dd className="font-semibold">{formatNaira(t.unattributedCash + t.unattributedTransfer)}</dd>
        </div>
      </dl>
      {(t.unattributedCash > 0 || t.unattributedTransfer > 0) && (
        <p className="text-sm text-muted-foreground">
          {t.unattributedCash > 0 && <>{formatNaira(t.unattributedCash)} of the cash is not named against a customer. </>}
          {t.unattributedTransfer > 0 && <>{formatNaira(t.unattributedTransfer)} of the transfers is not named. </>}
          This is normal for a rep who only writes down transfers and credit.
        </p>
      )}
      {t.unconfirmedTransfers > 0 && (
        <Alert tone="warning" title={`${t.unconfirmedTransfers} transfer or POS payment${t.unconfirmedTransfers === 1 ? "" : "s"} not yet seen in the bank (${formatNaira(t.unconfirmedAmount)})`}>
          <Link href="/dashboard/bank" className="font-semibold underline">Check them against your bank statement</Link>
        </Alert>
      )}
      {withEntries.map((d) => (
        <section key={d.id} aria-label={`Customers on ${d.repName}'s dispatch`}>
          <h3 className="font-semibold">
            <Link href={`/dashboard/dispatch/${d.id}`} className="underline-offset-4 hover:underline">{d.repName}</Link>
            <span className="font-normal text-muted-foreground"> · {d.number}</span>
          </h3>
          <EntryList dispatchId={d.id} entries={d.entries ?? []} canTick={canTick} />
        </section>
      ))}
    </Wrap>
  );
}
