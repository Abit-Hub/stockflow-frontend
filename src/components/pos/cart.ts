"use client";

import { useCallback, useRef, useState } from "react";
import type { Product } from "@/types";

export interface CartLine {
  product: Product;
  quantity: number;
}

export type AddResult = "added" | "out-of-stock" | "max";

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Cart state. A ref mirrors the lines so callbacks that outlive a render
 * (barcode scanner, keyboard listener) always see the current cart.
 */
export function useCart() {
  const [lines, setLines] = useState<CartLine[]>([]);
  const ref = useRef<CartLine[]>([]);

  const commit = useCallback((next: CartLine[]) => {
    ref.current = next;
    setLines(next);
  }, []);

  const add = useCallback(
    (product: Product): AddResult => {
      if (product.quantity <= 0) return "out-of-stock";
      const current = ref.current;
      const existing = current.find((l) => l.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.quantity) return "max";
        commit(current.map((l) => (l.product.id === product.id ? { ...l, quantity: l.quantity + 1 } : l)));
      } else {
        commit([...current, { product, quantity: 1 }]);
      }
      return "added";
    },
    [commit],
  );

  /** Sets a quantity, clamped to 1..stock. Never removes the line: use remove(). */
  const setQuantity = useCallback(
    (productId: string, quantity: number) => {
      commit(
        ref.current.map((l) =>
          l.product.id === productId
            ? { ...l, quantity: Math.min(l.product.quantity, Math.max(1, Math.floor(quantity))) }
            : l,
        ),
      );
    },
    [commit],
  );

  /** Removes a line and returns it with its position, so the caller can offer Undo. */
  const remove = useCallback(
    (productId: string) => {
      const index = ref.current.findIndex((l) => l.product.id === productId);
      if (index === -1) return null;
      const line = ref.current[index];
      commit(ref.current.filter((l) => l.product.id !== productId));
      return { line, index };
    },
    [commit],
  );

  const restore = useCallback(
    (line: CartLine, index: number) => {
      if (ref.current.some((l) => l.product.id === line.product.id)) return;
      const next = [...ref.current];
      next.splice(Math.min(index, next.length), 0, line);
      commit(next);
    },
    [commit],
  );

  const clear = useCallback(() => commit([]), [commit]);

  const itemCount = lines.reduce((n, l) => n + l.quantity, 0);
  const subtotal = round2(lines.reduce((sum, l) => sum + Number(l.product.sellingPrice) * l.quantity, 0));

  return { lines, add, setQuantity, remove, restore, clear, itemCount, subtotal };
}

export type DiscountType = "AMOUNT" | "PERCENTAGE";

/** Parses what the cashier typed. Returns the discount in naira, or an error to show under the field. */
export function computeDiscount(
  subtotal: number,
  type: DiscountType,
  raw: string,
): { amount: number; value: number; error?: string } {
  const text = raw.trim();
  if (!text) return { amount: 0, value: 0 };
  const value = Number(text.replace(/,/g, ""));
  if (!Number.isFinite(value) || value < 0) return { amount: 0, value: 0, error: "Enter a number, like 500" };
  if (type === "PERCENTAGE") {
    if (value > 100) return { amount: 0, value, error: "A percentage cannot be more than 100" };
    return { amount: round2((subtotal * value) / 100), value };
  }
  if (value > subtotal) return { amount: 0, value, error: "The discount is more than the cart total" };
  return { amount: round2(value), value };
}

/** Quick cash amounts: exact, then the next round notes above the total. */
export function cashSuggestions(total: number): number[] {
  if (total <= 0) return [];
  const steps = [500, 1000, 5000, 10000, 20000];
  const set = new Set<number>([total]);
  for (const step of steps) set.add(Math.ceil(total / step) * step);
  return [...set].sort((a, b) => a - b).slice(0, 4);
}

export { round2 };
