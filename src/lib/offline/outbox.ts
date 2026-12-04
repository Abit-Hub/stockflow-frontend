import { createStore, del, get, set, values } from "idb-keyval";

export type OutboxKind = "sale" | "expense" | "payment" | "dispatch" | "dispatchLines" | "reconcile";
export type OutboxStatus = "pending" | "syncing" | "conflict" | "synced";

export interface OutboxItem {
  /** The clientId, so a retry can never make a second record */
  id: string;
  kind: OutboxKind;
  method: "post" | "put";
  url: string;
  body: unknown;
  /** Plain words for the Sync page: "Sale of 3 items, ₦1,200" */
  label: string;
  /** Things that must happen in order (a dispatch's line changes then its reconcile). Others do not wait for a stuck group. */
  group?: string;
  businessId: string;
  userId: string;
  createdAt: number;
  attempts: number;
  nextAt: number;
  status: OutboxStatus;
  error?: string;
  httpStatus?: number;
  /** After syncing: what the server made (for "OFF-0007 became INV-...") */
  result?: { invoiceNumber?: string; repriced?: boolean };
  syncedAt?: number;
  /** Local receipt number for sales made offline */
  provisionalNumber?: string;
}

const store = () => createStore("stockflow-outbox", "items");
let _store: ReturnType<typeof createStore> | null = null;
const s = () => (_store ??= store());

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
export const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export async function listItems(): Promise<OutboxItem[]> {
  const all = await values<OutboxItem>(s());
  return all.sort((a, b) => a.createdAt - b.createdAt);
}

export async function putItem(item: OutboxItem) {
  await set(item.id, item, s());
  emit();
}

export async function getItem(id: string) {
  return get<OutboxItem>(id, s());
}

export async function removeItem(id: string) {
  await del(id, s());
  emit();
}

export async function updateItem(id: string, patch: Partial<OutboxItem>) {
  const cur = await getItem(id);
  if (!cur) return;
  await putItem({ ...cur, ...patch });
}

/** Items that still have to reach the server. */
export const isWaiting = (i: OutboxItem) => i.status === "pending" || i.status === "syncing";
export const needsAttention = (i: OutboxItem) => i.status === "conflict";

/** After the app was closed mid-send: put "syncing" back to "pending" so it is tried again (safe: same clientId). */
export async function releaseStuck() {
  for (const i of await listItems()) if (i.status === "syncing") await putItem({ ...i, status: "pending", nextAt: 0 });
}

/** Forget what synced more than a week ago. */
export async function pruneSynced(now = Date.now(), keepMs = 7 * 86_400_000) {
  for (const i of await listItems()) if (i.status === "synced" && now - (i.syncedAt ?? i.createdAt) > keepMs) await del(i.id, s());
  emit();
}

/** Device-wide counter for provisional receipt numbers (OFF-0001...). */
export function nextProvisionalNumber(): string {
  const key = "sf_off_counter";
  const n = (Number(localStorage.getItem(key)) || 0) + 1;
  localStorage.setItem(key, String(n));
  return `OFF-${String(n).padStart(4, "0")}`;
}
