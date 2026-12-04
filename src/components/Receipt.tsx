"use client";

import { forwardRef } from "react";
import Barcode from "react-barcode";
import { useSettings } from "@/hooks/useSettings";
import { formatDateTime, formatNaira, label, PAYMENT_LABELS } from "@/lib/format";
import type { BusinessSettings, Sale } from "@/types";

interface ReceiptProps {
  sale: Sale;
  /** Preview only: show these details instead of the saved settings. */
  settings?: BusinessSettings;
}

const rule = "my-2 border-t border-dashed border-black";

/**
 * 80mm thermal receipt. Pure black on white (thermal printers drop greys),
 * 72mm wide, two-line item rows so long names never get squeezed.
 */
const Receipt = forwardRef<HTMLDivElement, ReceiptProps>(function Receipt({ sale, settings: override }, ref) {
  const saved = useSettings().settings;
  const settings = override ?? saved;
  const footerLines = settings.receiptFooter
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const discount = Number(sale.discount);
  const tendered = sale.amountTendered != null ? Number(sale.amountTendered) : null;
  const change = sale.changeGiven != null ? Number(sale.changeGiven) : null;

  return (
    <div
      ref={ref}
      className="receipt mx-auto w-[72mm] bg-white px-[2mm] py-[4mm] text-[12px] leading-snug text-black"
      style={{ color: "#000", background: "#fff" }}
    >
      <div className="text-center">
        <p className="text-lg font-extrabold uppercase leading-tight">{settings.businessName}</p>
        {settings.address && <p>{settings.address}</p>}
        {settings.phone && <p>Tel: {settings.phone}</p>}
        {settings.email && <p>{settings.email}</p>}
      </div>

      <div className={rule} />

      <dl className="space-y-0.5">
        <Row k="Receipt" v={sale.invoiceNumber} />
        {sale.provisional && <p className="my-1 border border-black p-1 text-center font-bold">PENDING SYNC. Not final until sent.</p>}
        <Row k="Date" v={formatDateTime(sale.createdAt)} />
        <Row k="Served by" v={sale.cashier.name} />
        {sale.customerName && <Row k="Customer" v={sale.customerName} />}
        {sale.customerPhone && <Row k="Phone" v={sale.customerPhone} />}
      </dl>

      <div className={rule} />

      <ul className="space-y-1.5">
        {sale.items.map((item, i) => (
          <li key={i}>
            <p className="font-bold">{item.product.name}</p>
            <p className="flex justify-between tabular-nums">
              <span>
                {item.quantity} × {formatNaira(item.unitPrice)}
              </span>
              <span className="font-bold">{formatNaira(item.subtotal)}</span>
            </p>
          </li>
        ))}
      </ul>

      <div className={rule} />

      <dl className="space-y-0.5">
        <Row k="Subtotal" v={formatNaira(sale.subtotal)} />
        {discount > 0 && <Row k="Discount" v={`-${formatNaira(discount)}`} />}
      </dl>
      <p className="mt-1 flex items-baseline justify-between border-y-2 border-black py-1 text-xl font-extrabold tabular-nums">
        <span>Total</span>
        <span>{formatNaira(sale.total)}</span>
      </p>
      <dl className="mt-1 space-y-0.5">
        <Row k="Paid by" v={label(PAYMENT_LABELS, sale.paymentMethod)} />
        {tendered !== null && <Row k="Cash received" v={formatNaira(tendered)} />}
        {change !== null && change > 0 && <Row k="Change" v={formatNaira(change)} bold />}
      </dl>

      {!sale.provisional && (
        <div className="my-3 flex justify-center">
          <Barcode value={sale.invoiceNumber} width={1.4} height={36} fontSize={11} background="#ffffff" lineColor="#000000" />
        </div>
      )}

      <div className="space-y-0.5 text-center">
        {footerLines.map((line, i) => (
          <p key={i} className={i === 0 ? "font-bold" : undefined}>
            {line}
          </p>
        ))}
      </div>
    </div>
  );
});

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 tabular-nums ${bold ? "font-extrabold" : ""}`}>
      <dt>{k}</dt>
      <dd className="text-right">{v}</dd>
    </div>
  );
}

export default Receipt;
