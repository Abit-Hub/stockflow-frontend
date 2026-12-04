import { apiClient } from "@/lib/api/client";
import { classify } from "./classify";
import { loadIdentity } from "./identity";
import { listItems, pruneSynced, updateItem, type OutboxItem } from "./outbox";

const GAP_MS = 300; // the server allows 100 requests per 15 minutes per address: do not burst
const REQUEST_TIMEOUT_MS = 20_000;

let running = false;
let pausedUntil = 0;
const doneHandlers = new Set<(item: OutboxItem) => void>();
export const onSynced = (h: (item: OutboxItem) => void) => {
  doneHandlers.add(h);
  return () => void doneHandlers.delete(h);
};

export type SyncState = "idle" | "syncing" | "offline" | "signed-out";
let state: SyncState = "idle";
const stateListeners = new Set<() => void>();
const setState = (s: SyncState) => {
  state = s;
  stateListeners.forEach((l) => l());
};
export const getSyncState = () => state;
export const subscribeSyncState = (l: () => void) => {
  stateListeners.add(l);
  return () => void stateListeners.delete(l);
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Sends what is waiting, oldest first, one at a time. Safe to call as often as you like.
 * Nothing is ever dropped: a refusal becomes "needs attention" and stays until a person decides.
 */
export async function syncNow(opts: { manual?: boolean } = {}) {
  if (running) return;
  const who = loadIdentity();
  if (!who) return;
  running = true;
  setState("syncing");
  try {
    const stuckGroups = new Set<string>();
    for (const item of await listItems()) {
      if (item.status === "synced" || item.businessId !== who.businessId) continue; // another business's work waits for its own sign-in
      if (item.status === "conflict") {
        if (item.group) stuckGroups.add(item.group);
        continue;
      }
      if (item.group && stuckGroups.has(item.group)) continue;
      const now = Date.now();
      if (!opts.manual && (item.nextAt > now || pausedUntil > now)) {
        if (item.group) stuckGroups.add(item.group);
        continue;
      }

      await updateItem(item.id, { status: "syncing" });
      try {
        const res = await apiClient.request({ method: item.method, url: item.url, data: item.body, timeout: REQUEST_TIMEOUT_MS });
        const sale = res.data?.data?.sale;
        const done: OutboxItem = {
          ...item,
          status: "synced",
          syncedAt: Date.now(),
          error: undefined,
          result: { invoiceNumber: sale?.invoiceNumber, repriced: res.data?.data?.repriced === true },
        };
        await updateItem(item.id, done);
        doneHandlers.forEach((h) => h(done));
        await sleep(GAP_MS);
      } catch (err) {
        const v = classify(err, item.attempts);
        if (v.kind === "conflict") {
          await updateItem(item.id, { status: "conflict", error: v.message, httpStatus: v.status, attempts: item.attempts + 1 });
          if (item.group) stuckGroups.add(item.group);
          continue;
        }
        if (v.kind === "network") {
          await updateItem(item.id, { status: "pending", attempts: item.attempts + 1, nextAt: Date.now() + 5_000 });
          setState("offline");
          return; // no point trying the rest
        }
        if (v.kind === "auth") {
          await updateItem(item.id, { status: "pending", nextAt: Date.now() + 5_000 });
          setState("signed-out");
          return; // the sign-in must be renewed first; the queue is kept
        }
        // the server asked us to wait
        pausedUntil = Date.now() + v.afterMs;
        await updateItem(item.id, { status: "pending", attempts: item.attempts + 1, nextAt: Date.now() + v.afterMs, error: "The server is busy. Trying again shortly." });
        return;
      }
    }
    await pruneSynced();
    setState("idle");
  } finally {
    running = false;
    if (state === "syncing") setState("idle");
  }
}
