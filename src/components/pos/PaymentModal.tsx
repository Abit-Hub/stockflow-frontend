"use client";

import { useMemo, useState } from "react";
import { Button, Field, Input, Modal, MoneyInput, SegmentedControl, Select } from "@/components/ui";
import { formatNaira, PAYMENT_LABELS, RECEIPT_METHODS, type PaymentMethod } from "@/lib/format";
import { CustomerPicker } from "@/components/customers/CustomerPicker";
import { cashSuggestions, computeDiscount, round2, type DiscountType } from "./cart";

export interface PaymentResult {
  paymentMethod: PaymentMethod;
  discount: number; // the raw value; the server applies it per discountType
  discountType: DiscountType;
  amountTendered?: number;
  customerName?: string;
  customerPhone?: string;
  /** Paid now, when less than the total; the rest goes on the customer's account */
  amountPaid?: number;
  customerId?: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subtotal: number;
  itemCount: number;
  submitting: boolean;
  onConfirm: (result: PaymentResult) => void;
  /** Distribution, manager or owner: may leave part or all of the sale owing */
  canCredit?: boolean;
}

const METHODS = RECEIPT_METHODS.map((value) => ({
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

function PaymentForm({ onOpenChange, subtotal, itemCount, submitting, onConfirm, canCredit }: Props) {
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [cash, setCash] = useState("");
  const [showDiscount, setShowDiscount] = useState(false);
  const [discountType, setDiscountType] = useState<DiscountType>("AMOUNT");
  const [discountRaw, setDiscountRaw] = useState("");
  const [showCustomer, setShowCustomer] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [onAccount, setOnAccount] = useState(false);
  const [paidRaw, setPaidRaw] = useState("");
  const [customerId, setCustomerId] = useState("");

  const discount = computeDiscount(subtotal, discountType, discountRaw);
  const total = round2(subtotal - discount.amount);

  // Part or none paid now: the rest is owed on the customer's account
  const paidNum = paidRaw.trim() === "" ? 0 : Number(paidRaw.replace(/,/g, ""));
  const paidNow = onAccount ? paidNum : total;
  const owed = round2(total - paidNow);
  const paidValid = !onAccount || (Number.isFinite(paidNum) && paidNum >= 0 && paidNum < total);
  const takesMoney = paidNow > 0;

  const tendered = cash.trim() === "" ? null : Number(cash.replace(/,/g, ""));
  const tenderedValid = tendered === null || (Number.isFinite(tendered) && tendered >= 0);
  const change = method === "CASH" && takesMoney && tendered !== null && tenderedValid ? round2(tendered - paidNow) : null;
  const short = change !== null && change < 0;

  const suggestions = useMemo(() => cashSuggestions(paidNow > 0 ? paidNow : total), [paidNow, total]);
  const canCharge = total > 0 && !discount.error && tenderedValid && !short && paidValid && (!onAccount || !!customerId);

  const submit = () => {
    if (!canCharge) return;
    onConfirm({
      paymentMethod: onAccount && !takesMoney ? "CREDIT" : method,
      amountPaid: onAccount ? paidNum : undefined,
      customerId: onAccount ? customerId : undefined,
      discount: discount.value,
      discountType,
      amountTendered: method === "CASH" && takesMoney && tendered !== null ? tendered : undefined,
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

      {canCredit && !onAccount && (
        <Button type="button" variant="link" className="-ml-4" onClick={() => setOnAccount(true)}>
          Customer is paying only part, or nothing, now
        </Button>
      )}
      {onAccount && (
        <div className="space-y-3 rounded-lg border border-border p-3">
          <Field label="Paid now" hint="Leave empty if nothing is paid now." error={!paidValid ? `Must be less than ${formatNaira(total)}` : undefined}>
            <MoneyInput value={paidRaw} onChange={(e) => setPaidRaw(e.target.value)} placeholder="0" />
          </Field>
          <CustomerPicker value={customerId} onChange={(id) => setCustomerId(id)} label="Customer who owes the rest" required />
          {paidValid && (
            <p role="status" className="font-display text-xl font-extrabold tabular-nums text-warning-soft-foreground">
              {formatNaira(owed)} will be owed
            </p>
          )}
          <Button type="button" variant="link" className="-ml-4" onClick={() => { setOnAccount(false); setPaidRaw(""); setCustomerId(""); }}>
            Customer pays in full instead
          </Button>
        </div>
      )}

      {takesMoney && <SegmentedControl label="Payment method" value={method} onChange={setMethod} options={METHODS} />}

      {method === "CASH" && takesMoney && (
        <div className="space-y-3">
          <Field label="Cash received" error={!tenderedValid ? "Enter the amount in naira, like 5000" : undefined}>
            <MoneyInput
              value={cash}
              onChange={(e) => setCash(e.target.value)}
              placeholder={String(paidNow)}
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

      {onAccount ? null : !showCustomer ? (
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
          {onAccount ? (takesMoney ? `Take ${formatNaira(paidNow)}, ${formatNaira(owed)} owed` : `Put ${formatNaira(total)} on account`) : `Charge ${formatNaira(total)}`}
        </Button>
      </div>
    </form>
  );
}
