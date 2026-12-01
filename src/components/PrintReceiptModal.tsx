"use client";

import { useRef } from "react";
import { Printer } from "lucide-react";
import { useReactToPrint } from "react-to-print";
import { Button, Modal, useToast } from "@/components/ui";
import type { Sale } from "@/types";
import Receipt from "./Receipt";

interface Props {
  sale: Sale;
  onClose: () => void;
}

// Sizes the printed page to an 80mm roll; the receipt itself is 72mm inside it.
const PAGE_STYLE = `@page { size: 80mm auto; margin: 0 } html, body { margin: 0; background: #fff }`;

export default function PrintReceiptModal({ sale, onClose }: Props) {
  const toast = useToast();
  const receiptRef = useRef<HTMLDivElement>(null);

  const print = useReactToPrint({
    contentRef: receiptRef,
    documentTitle: `Receipt-${sale.invoiceNumber}`,
    pageStyle: PAGE_STYLE,
    onPrintError: () => toast.error("The receipt could not be sent to the printer. Try again."),
  });

  return (
    <Modal
      open
      onOpenChange={(o) => !o && onClose()}
      title="Receipt"
      description={sale.invoiceNumber}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button onClick={() => print()} data-autofocus>
            <Printer /> Print receipt
          </Button>
        </>
      }
    >
      <div className="max-h-[60dvh] overflow-auto rounded-md bg-surface-2 p-3">
        <div className="shadow-card">
          <Receipt ref={receiptRef} sale={sale} />
        </div>
      </div>
    </Modal>
  );
}
