"use client";

import { ShoppingCart, Trash2 } from "lucide-react";
import { EmptyState, IconButton, QuantityStepper } from "@/components/ui";
import { formatNaira } from "@/lib/format";
import type { CartLine } from "./cart";

interface Props {
  lines: CartLine[];
  onQuantity: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
}

/** The items in the cart. Used in the side column and in the phone cart sheet. */
export function CartLines({ lines, onQuantity, onRemove }: Props) {
  if (lines.length === 0) {
    return (
      <EmptyState
        icon={<ShoppingCart />}
        title="The cart is empty"
        hint="Tap a product, or scan its barcode, to add it."
        className="py-10"
      />
    );
  }

  return (
    <ul className="divide-y divide-border">
      {lines.map(({ product, quantity }) => (
        <li key={product.id} className="py-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold leading-snug">{product.name}</p>
              <p className="text-sm text-muted-foreground tabular-nums">{formatNaira(product.sellingPrice)} each</p>
            </div>
            <p className="shrink-0 font-display text-lg font-extrabold tabular-nums">
              {formatNaira(Number(product.sellingPrice) * quantity)}
            </p>
          </div>
          <div className="mt-2 flex items-center justify-between gap-3">
            <QuantityStepper
              label={`Quantity of ${product.name}`}
              value={quantity}
              min={1}
              max={product.quantity}
              onChange={(n) => onQuantity(product.id, n)}
            />
            <IconButton aria-label={`Remove ${product.name}`} variant="danger-soft" onClick={() => onRemove(product.id)}>
              <Trash2 />
            </IconButton>
          </div>
          {quantity >= product.quantity && (
            <p className="mt-1.5 text-sm text-warning-soft-foreground">That is all the stock there is.</p>
          )}
        </li>
      ))}
    </ul>
  );
}
