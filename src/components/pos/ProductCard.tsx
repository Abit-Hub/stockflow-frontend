"use client";

import { Plus } from "lucide-react";
import { Badge } from "@/components/ui";
import { formatNaira } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";

interface Props {
  product: Product;
  inCart: number;
  /** True for a moment after this product was added, to confirm the tap. */
  flash: boolean;
  onAdd: (product: Product) => void;
}

/** One tappable product. Stock state is written out, never colour alone. */
export function ProductCard({ product, inCart, flash, onAdd }: Props) {
  const out = product.quantity <= 0;
  const low = !out && product.quantity <= product.reorderLevel;

  return (
    <button
      type="button"
      disabled={out}
      onClick={() => onAdd(product)}
      aria-label={`${product.name}, ${formatNaira(product.sellingPrice)}${out ? ", out of stock" : ""}`}
      className={cn(
        "relative flex min-h-32 flex-col justify-between rounded-lg border bg-surface p-3 text-left shadow-card transition-colors",
        out
          ? "cursor-not-allowed border-border opacity-60"
          : "border-border hover:border-primary active:bg-primary-soft",
        flash && "sf-added border-primary",
      )}
    >
      <span className="line-clamp-2 text-base font-semibold leading-snug">{product.name}</span>
      <span className="mt-2 flex items-end justify-between gap-2">
        <span>
          <span className="block font-display text-xl font-extrabold tabular-nums tracking-tight">
            {formatNaira(product.sellingPrice)}
          </span>
          {out ? (
            <Badge tone="danger" className="mt-1">Out of stock</Badge>
          ) : low ? (
            <Badge tone="warning" className="mt-1">{product.quantity} left</Badge>
          ) : (
            <span className="mt-1 block text-xs text-muted-foreground">{product.quantity} in stock</span>
          )}
        </span>
        {!out && (
          <span
            aria-hidden
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-full",
              inCart > 0 ? "bg-primary text-primary-foreground" : "bg-primary-soft text-primary-soft-foreground",
            )}
          >
            {inCart > 0 ? <span className="text-sm font-bold tabular-nums">{inCart}</span> : <Plus className="size-5" />}
          </span>
        )}
      </span>
    </button>
  );
}
