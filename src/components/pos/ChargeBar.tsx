"use client";

import { ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui";
import { formatNaira, pluralize } from "@/lib/format";

interface Props {
  itemCount: number;
  subtotal: number;
  onOpenCart: () => void;
  onCharge: () => void;
}

/**
 * Phones and tablets: pinned above the tab bar once the cart has something in it.
 * Left side opens the cart; the big button goes straight to payment.
 */
export function ChargeBar({ itemCount, subtotal, onOpenCart, onCharge }: Props) {
  if (itemCount === 0) return null;
  return (
    <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 border-t border-border bg-surface px-3 py-2 shadow-sheet lg:hidden">
      <div className="mx-auto flex max-w-xl items-center gap-3">
        <button
          type="button"
          onClick={onOpenCart}
          className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-md px-2 text-left hover:bg-surface-2"
        >
          <span aria-hidden className="relative grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-soft-foreground">
            <ShoppingCart className="size-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold">{pluralize(itemCount, "item")}</span>
            <span className="block text-xs text-muted-foreground">Review cart</span>
          </span>
        </button>
        <Button size="lg" onClick={onCharge} className="shrink-0 tabular-nums">
          Charge {formatNaira(subtotal)}
        </Button>
      </div>
    </div>
  );
}
