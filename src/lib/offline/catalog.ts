import { createStore, del, get, set } from "idb-keyval";
import type { Category, Product } from "@/types";
import { listItems } from "./outbox";

/**
 * A copy of the product list and categories kept on the device, so the till still shows products with no signal.
 * It is refreshed whenever the app is online, and cleared at logout.
 */
let _store: ReturnType<typeof createStore> | null = null;
const s = () => (_store ??= createStore("stockflow-catalog", "data"));

interface Saved<T> {
  at: number;
  items: T[];
}

export async function saveCatalog(products: Product[], categories: Category[]) {
  await set("products", { at: Date.now(), items: products } satisfies Saved<Product>, s());
  await set("categories", { at: Date.now(), items: categories } satisfies Saved<Category>, s());
}

export const loadProducts = () => get<Saved<Product>>("products", s());
export const loadCategories = () => get<Saved<Category>>("categories", s());

export async function clearCatalog() {
  await del("products", s());
  await del("categories", s());
}

/** Packs already promised to queued sales, per product. */
export async function pendingSold(): Promise<Map<string, number>> {
  const m = new Map<string, number>();
  for (const i of await listItems()) {
    if (i.kind !== "sale" || (i.status !== "pending" && i.status !== "syncing" && i.status !== "conflict")) continue;
    const items = (i.body as { items?: { productId: string; quantity: number }[] }).items ?? [];
    for (const l of items) m.set(l.productId, (m.get(l.productId) ?? 0) + l.quantity);
  }
  return m;
}

/** Stock as it really is for this device: what the server last said, less sales still waiting to be sent. */
export function overlayPending<T extends Pick<Product, "id" | "quantity">>(products: T[], pending: Map<string, number>): T[] {
  if (pending.size === 0) return products;
  return products.map((p) => {
    const n = pending.get(p.id);
    return n ? { ...p, quantity: Math.max(0, p.quantity - n) } : p;
  });
}

/** Search and category filtering done on the device. */
export function filterLocal(products: Product[], o: { search?: string; categoryId?: string }): Product[] {
  const q = o.search?.trim().toLowerCase();
  return products.filter((p) => {
    if (o.categoryId && p.category?.id !== o.categoryId) return false;
    if (!q) return true;
    return [p.name, p.sku, p.barcode ?? ""].some((v) => v.toLowerCase().includes(q));
  });
}
