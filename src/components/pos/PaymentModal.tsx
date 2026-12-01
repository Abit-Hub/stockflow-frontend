"use client";

import { useMemo, useState } from "react";
import { Button, Field, Input, Modal, MoneyInput, SegmentedControl, Select } from "@/components/ui";
import { formatNaira, PAYMENT_LABELS, type PaymentMethod } from "@/lib/format";
import { cashSuggestions, computeDiscount, round2, type DiscountType } from "./cart";

export interface PaymentResult {
  paymentMethod: PaymentMethod;
  discount: number; // the raw value; the server applies it per discountType
  discountType: DiscountType;
  amountTendered?: number;
  customerName?: string;
  customerPhone?: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subtotal: number;
  itemCount: number;
  submitting: boolean;
  onConfirm: (result: PaymentResult) => void;
}

const METHODS = (Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((value) => ({
  value,
  label: PAYMENT_LABELS[value],
}));

/**
 * Take payment: method, cash received with live change, and optional discount
 * and customer details tucked behind links so the common sale stays short.
 * The inner form is mounted only while the dialog is open, so every sale
 * starts fresh: Cash selected, nothing carried over from the last one.
 */
export function PaymentModal(props: Props) {
  return (
    <Modal
      open={props.open}
      onOpenChange={props.onOpenChange}
      title="Take payment"
      size="md"
    >
      {props.open && <PaymentForm {...props} />}
    </Modal>
  );
}

function PaymentForm({ onOpenChange, subtotal, itemCount, submitting, onConfirm }: Props) {
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [cash, setCash] = useState("");
  const [showDiscount, setShowDiscount] = useState(false);
  const [discountType, setDiscountType] = useState<DiscountType>("AMOUNT");
  const [discountRaw, setDiscountRaw] = useState("");
  const [showCustomer, setShowCustomer] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");

  const discount = computeDiscount(subtotal, discountType, discountRaw);
  const total = round2(subtotal - discount.amount);

  const tendered = cash.trim() === "" ? null : Number(cash.replace(/,/g, ""));
  const tenderedValid = tendered === null || (Number.isFinite(tendered) && tendered >= 0);
  const change = method === "CASH" && tendered !== null && tenderedValid ? round2(tendered - total) : null;
  const short = change !== null && change < 0;

  const suggestions = useMemo(() => cashSuggestions(total), [total]);
  const canCharge = total > 0 && !discount.error && tenderedValid && !short;

  const submit = () => {
    if (!canCharge) return;
    onConfirm({
      paymentMethod: method,
      discount: discount.value,
      discountType,
      amountTendered: method === "CASH" && tendered !== null ? tendered : undefined,
      customerName: customerName.trim() || undefined,
      customerPhone: customerPhone.trim() || undefined,
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="space-y-5"
    >
      <div className="rounded-lg bg-primary-soft px-4 py-4 text-primary-soft-foreground">
        <p className="text-sm font-medium">
          {itemCount} {itemCount === 1 ? "item" : "items"}
          {discount.amount > 0 && ` · ${formatNaira(discount.amount)} off`}
        </p>
        <p className="font-display text-4xl font-extrabold tabular-nums tracking-tight">{formatNaira(total)}</p>
      </div>

      <SegmentedControl label="Payment method" value={method} onChange={setMethod} options={METHODS} />

      {method === "CASH" && (
        <div className="space-y-3">
          <Field label="Cash received" error={!tenderedValid ? "Enter the amount in naira, like 5000" : undefined}>
            <MoneyInput
              value={cash}
              onChange={(e) => setCash(e.target.value)}
              placeholder={String(total)}
              data-autofocus
            />
          </Field>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Quick cash amounts">
            {suggestions.map((amount) => (
              <Button
                key={amount}
                variant={tendered === amount ? "primary" : "secondary"}
                onClick={() => setCash(String(amount))}
              >
                {amount === total ? "Exact" : formatNaira(amount)}
              </Button>
            ))}
          </div>
          <p
            role="status"
            className={
              short
                ? "font-semibold text-danger-soft-foreground"
                : change !== null
                  ? "font-display text-2xl font-extrabold text-success-soft-foreground"
                  : "text-sm text-muted-foreground"
            }
          >
            {short
              ? `Short by ${formatNaira(-change!)}`
              : change !== null
                ? `Give back ${formatNaira(change)}`
                : "Enter the cash received to see the change."}
          </p>
        </div>
      )}

      {!showDiscount ? (
        <Button variant="link" className="-ml-4" onClick={() => setShowDiscount(true)}>
          Add a discount
        </Button>
      ) : (
        <div className="grid grid-cols-[1fr_auto] items-end gap-2">
          <Field label="Discount" error={discount.error}>
            <MoneyInput value={discountRaw} onChange={(e) => setDiscountRaw(e.target.value)} placeholder="0" />
          </Field>
          <Field label="Type" hideLabel>
            <Select value={discountType} onChange={(e) => setDiscountType(e.target.value as DiscountType)}>
              <option value="AMOUNT">Naira</option>
              <option value="PERCENTAGE">Percent</option>
            </Select>
          </Field>
        </div>
      )}

      {!showCustomer ? (
        <div>
          <Button variant="link" className="-ml-4" onClick={() => setShowCustomer(true)}>
            Add customer details
          </Button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Customer name">
            <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} autoComplete="off" />
          </Field>
          <Field label="Customer phone">
            <Input
              type="tel"
              inputMode="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              autoComplete="off"
            />
          </Field>
        </div>
      )}

      <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={submitting}>
          Back to cart
        </Button>
        <Button type="submit" size="lg" loading={submitting} disabled={!canCharge}>
          Charge {formatNaira(total)}
        </Button>
      </div>
    </form>
  );
}
