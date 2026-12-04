import { apiClient } from "@/lib/api/client";
import { classify } from "./classify";
import { loadIdentity } from "./identity";
import { putItem, type OutboxItem, type OutboxKind } from "./outbox";
import { syncNow } from "./sync";

export interface WriteSpec {
  kind: OutboxKind;
  method: "post" | "put";
  url: string;
  body: object;
  label: string;
  group?: string;
  /** Set for sales made offline */
  provisionalNumber?: string;
}

const REQUEST_TIMEOUT_MS = 15_000;

export type SubmitResult<T> = { queued: false; data: T } | { queued: true; item: OutboxItem };

/**
 * Sends a write now. If there is no answer (offline, timed out), keeps it on this device with the same
 * clientId and sends it when signal returns. Because the id is the same, a request that did reach the
 * server but whose answer was lost is recognised and not done twice.
 */
export async function submitWrite<T = unknown>(spec: WriteSpec): Promise<SubmitResult<T>> {
  try {
    const res = await apiClient.request({ method: spec.method, url: spec.url, data: spec.body, timeout: REQUEST_TIMEOUT_MS });
    return { queued: false, data: res.data as T };
  } catch (err) {
    if (classify(err).kind !== "network") throw err;
    const who = loadIdentity();
    const id = (spec.body as { clientId?: string }).clientId;
    if (!who || !id) throw err; // cannot keep it safely: tell the person
    const item: OutboxItem = {
      id,
      kind: spec.kind,
      method: spec.method,
      url: spec.url,
      body: spec.body,
      label: spec.label,
      group: spec.group,
      businessId: who.businessId,
      userId: who.userId,
      createdAt: Date.now(),
      attempts: 0,
      nextAt: 0,
      status: "pending",
      provisionalNumber: spec.provisionalNumber,
    };
    await putItem(item);
    void syncNow(); // in case it was only a blip
    return { queued: true, item };
  }
}

export const newClientId = () => crypto.randomUUID();
