"use client";

import { CheckCircle2, Printer } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { formatNaira, label, PAYMENT_LABELS } from "@/lib/format";
import type { Sale } from "@/types";

interface Props {
  sale: Sale | null;
  onNewSale: () => void;
  onPrint: () => void;
}

/** Shown after a sale. "New sale" is the main action and has focus, so Enter starts the next one. */
export function SaleDoneModal({ sale, onNewSale, onPrint }: Props) {
  const change = sale?.changeGiven ? Number(sale.changeGiven) : 0;
  return (
    <Modal
      open={!!sale}
      onOpenChange={(o) => !o && onNewSale()}
      title="Sale recorded"
      size="sm"
      compact
      footer={
        <>
          <Button variant="secondary" onClick={onPrint}>
            <Printer /> Print receipt
          </Button>
          <Button onClick={onNewSale} data-autofocus>
            New sale
          </Button>
        </>
      }
    >
      {sale && (
        <div className="space-y-4 text-center">
          <span aria-hidden className="mx-auto grid size-14 place-items-center rounded-full bg-success-soft text-success-soft-foreground">
            <CheckCircle2 className="size-8" />
          </span>
          <div>
            <p className="font-display text-4xl font-extrabold tabular-nums tracking-tight">{formatNaira(sale.total)}</p>
            <p className="mt-1 text-muted-foreground">
              {label(PAYMENT_LABELS, sale.paymentMethod)} · {sale.invoiceNumber}
            </p>
          </div>
          {change > 0 && (
            <p className="rounded-lg bg-success-soft px-4 py-3 font-display text-2xl font-extrabold text-success-soft-foreground">
              Give back {formatNaira(change)}
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}
