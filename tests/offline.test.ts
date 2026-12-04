import { beforeEach, describe, expect, it, vi } from "vitest";

const request = vi.fn();
vi.mock("@/lib/api/client", () => ({ apiClient: { request: (...a: unknown[]) => request(...a) } }));

import { backoffMs, classify, waitFromHeaders } from "@/lib/offline/classify";
import { saveIdentity } from "@/lib/offline/identity";
import { listItems, nextProvisionalNumber, putItem, removeItem, type OutboxItem } from "@/lib/offline/outbox";
import { submitWrite } from "@/lib/offline/submit";
import { syncNow } from "@/lib/offline/sync";
import { filterLocal, overlayPending, pendingSold } from "@/lib/offline/catalog";
import type { Product } from "@/types";

const httpErr = (status: number, message = "no", headers: Record<string, string> = {}) => ({ response: { status, data: { message }, headers } });
const netErr = () => ({ message: "Network Error" }); // axios: no response at all

const who = { userId: "u1", businessId: "b1", name: "Ada", role: "TECHNICIAN" };
const item = (id: string, over: Partial<OutboxItem> = {}): OutboxItem => ({
  id, kind: "expense", method: "post", url: "/expenses", body: { clientId: id }, label: id, businessId: "b1", userId: "u1",
  createdAt: Date.now(), attempts: 0, nextAt: 0, status: "pending", ...over,
});

beforeEach(async () => {
  request.mockReset();
  localStorage.clear();
  saveIdentity(who);
  for (const i of await listItems()) await removeItem(i.id);
});

describe("classify", () => {
  it("no response is offline, not a refusal", () => expect(classify(netErr()).kind).toBe("network"));
  it("5xx, 408 and 429 are retried", () => {
    for (const s of [500, 502, 503, 408, 429]) expect(classify(httpErr(s)).kind).toBe("retry");
  });
  it("400, 403, 404, 409, 423 need a person", () => {
    for (const s of [400, 403, 404, 409, 423]) {
      const v = classify(httpErr(s, "Day is closed"));
      expect(v).toMatchObject({ kind: "conflict", status: s, message: "Day is closed" });
    }
  });
  it("401 means sign in again", () => expect(classify(httpErr(401)).kind).toBe("auth"));
  it("429 honours the server's wait", () => {
    expect(classify(httpErr(429, "x", { "retry-after": "90" }))).toEqual({ kind: "retry", afterMs: 90_000 });
    expect(waitFromHeaders({ "ratelimit-reset": "30" })).toBe(30);
    expect(waitFromHeaders({})).toBeUndefined();
  });
  it("backoff grows and is capped", () => {
    expect(backoffMs(0)).toBe(5000);
    expect(backoffMs(1)).toBe(10000);
    expect(backoffMs(30)).toBe(300000);
  });
});

describe("submitWrite", () => {
  it("sends straight away when online and keeps nothing", async () => {
    request.mockResolvedValue({ data: { ok: 1 } });
    const r = await submitWrite({ kind: "expense", method: "post", url: "/expenses", body: { clientId: "abc12345" }, label: "x" });
    expect(r.queued).toBe(false);
    expect(await listItems()).toHaveLength(0);
  });
  it("keeps it with the same id when there is no signal", async () => {
    request.mockRejectedValue(netErr());
    const r = await submitWrite({ kind: "sale", method: "post", url: "/sales", body: { clientId: "sale-0001" }, label: "Sale" });
    expect(r.queued).toBe(true);
    const [saved] = await listItems();
    expect(saved).toMatchObject({ id: "sale-0001", status: "pending", businessId: "b1", url: "/sales" });
  });
  it("a refusal is shown to the person, never queued", async () => {
    request.mockRejectedValue(httpErr(400, "Insufficient stock"));
    await expect(submitWrite({ kind: "sale", method: "post", url: "/sales", body: { clientId: "sale-0002" }, label: "S" })).rejects.toBeTruthy();
    expect(await listItems()).toHaveLength(0);
  });
});

describe("sync runner", () => {
  it("sends oldest first, once each, and marks them synced", async () => {
    await putItem(item("a1111111", { createdAt: 1 }));
    await putItem(item("b2222222", { createdAt: 2 }));
    request.mockResolvedValue({ data: { data: {} } });
    await syncNow({ manual: true });
    expect(request.mock.calls.map((c) => (c[0] as { data: { clientId: string } }).data.clientId)).toEqual(["a1111111", "b2222222"]);
    expect((await listItems()).map((i) => i.status)).toEqual(["synced", "synced"]);
    request.mockClear();
    await syncNow({ manual: true });
    expect(request).not.toHaveBeenCalled(); // never sent again
  });
  it("stops at the first sign of no network and keeps everything", async () => {
    await putItem(item("a1111111", { createdAt: 1 }));
    await putItem(item("b2222222", { createdAt: 2 }));
    request.mockRejectedValue(netErr());
    await syncNow({ manual: true });
    expect(request).toHaveBeenCalledTimes(1);
    expect((await listItems()).map((i) => i.status)).toEqual(["pending", "pending"]);
  });
  it("a refusal becomes needs-attention with the reason, and the next item still goes", async () => {
    await putItem(item("a1111111", { createdAt: 1 }));
    await putItem(item("b2222222", { createdAt: 2 }));
    request.mockRejectedValueOnce(httpErr(423, "Day is closed")).mockResolvedValue({ data: { data: {} } });
    await syncNow({ manual: true });
    const [a, b] = await listItems();
    expect(a).toMatchObject({ status: "conflict", error: "Day is closed", httpStatus: 423 });
    expect(b.status).toBe("synced");
  });
  it("a stuck item holds back later steps of the same dispatch, but not other work", async () => {
    await putItem(item("lines-1", { createdAt: 1, group: "dispatch-1", kind: "dispatchLines" }));
    await putItem(item("reconcile-1", { createdAt: 2, group: "dispatch-1", kind: "reconcile" }));
    await putItem(item("exp-other", { createdAt: 3 }));
    request.mockRejectedValueOnce(httpErr(400, "Already reconciled")).mockResolvedValue({ data: { data: {} } });
    await syncNow({ manual: true });
    const by = Object.fromEntries((await listItems()).map((i) => [i.id, i.status]));
    expect(by).toEqual({ "lines-1": "conflict", "reconcile-1": "pending", "exp-other": "synced" });
  });
  it("an expired sign-in pauses and keeps the queue", async () => {
    await putItem(item("a1111111"));
    request.mockRejectedValue(httpErr(401));
    await syncNow({ manual: true });
    expect((await listItems())[0].status).toBe("pending");
  });
  it("does not send another business's work", async () => {
    await putItem(item("a1111111", { businessId: "other" }));
    await syncNow({ manual: true });
    expect(request).not.toHaveBeenCalled();
    expect((await listItems())[0].status).toBe("pending");
  });
  it("a busy server (429) pauses everything without losing it", async () => {
    await putItem(item("a1111111", { createdAt: 1 }));
    await putItem(item("b2222222", { createdAt: 2 }));
    request.mockRejectedValue(httpErr(429, "slow down", { "retry-after": "60" }));
    await syncNow({ manual: true });
    expect(request).toHaveBeenCalledTimes(1);
    expect((await listItems()).every((i) => i.status === "pending")).toBe(true);
  });
  it("without a signed-in person nothing is sent", async () => {
    localStorage.clear();
    await putItem(item("a1111111"));
    await syncNow({ manual: true });
    expect(request).not.toHaveBeenCalled();
  });
});

describe("stock while sales wait", () => {
  const prod = (id: string, q: number, name = id): Product => ({ id, name, sku: id.toUpperCase(), quantity: q, category: { id: "c1", name: "C" } } as Product);
  it("takes queued packs off what the till shows, never below zero", async () => {
    await putItem(item("sale-1111", { kind: "sale", body: { clientId: "sale-1111", items: [{ productId: "p1", quantity: 3 }] } }));
    await putItem(item("sale-2222", { kind: "sale", body: { clientId: "sale-2222", items: [{ productId: "p1", quantity: 9 }] } }));
    const pending = await pendingSold();
    expect(pending.get("p1")).toBe(12);
    expect(overlayPending([prod("p1", 10), prod("p2", 5)], pending).map((p) => p.quantity)).toEqual([0, 5]);
  });
  it("a sale that was synced no longer counts, a refused one still does until discarded", async () => {
    await putItem(item("sale-3333", { kind: "sale", status: "synced", body: { items: [{ productId: "p1", quantity: 4 }] } }));
    await putItem(item("sale-4444", { kind: "sale", status: "conflict", body: { items: [{ productId: "p1", quantity: 2 }] } }));
    expect((await pendingSold()).get("p1")).toBe(2);
  });
  it("searches by name, code and category on the device", () => {
    const list = [{ ...prod("p1", 1, "Cotton 15g"), barcode: "123456" }, { ...prod("p2", 1, "Gauze"), category: { id: "c2", name: "G" } }] as Product[];
    expect(filterLocal(list, { search: "cotton" })).toHaveLength(1);
    expect(filterLocal(list, { search: "123456" })).toHaveLength(1);
    expect(filterLocal(list, { categoryId: "c2" }).map((p) => p.id)).toEqual(["p2"]);
  });
});

describe("provisional receipts", () => {
  it("numbers count up on the device", () => {
    expect([nextProvisionalNumber(), nextProvisionalNumber()]).toEqual(["OFF-0001", "OFF-0002"]);
  });
});
