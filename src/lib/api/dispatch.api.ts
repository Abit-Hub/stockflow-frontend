import { apiClient } from "./client";
import { submitWrite } from "../offline/submit";
import type { DaySheet, Dispatch } from "@/types";

export interface NewDispatch {
  date?: string;
  stockUntracked?: boolean;
  fromLocationId?: string;
  repName: string;
  vehicle?: string;
  area?: string;
  notes?: string;
  clientId?: string;
  lines: { productId: string; loadedPacks: number }[];
}

export interface LineChange {
  productId: string;
  loadedPacks?: number;
  returnedPacks?: number;
}

export interface CreditLine {
  customerId: string;
  amount: number;
}

export interface Correction {
  lines?: LineChange[];
  cashCollected?: number;
  transferCollected?: number;
  credits?: CreditLine[];
  overrideLimit?: boolean;
  reason: string;
}

const one = (r: { data: { data: { dispatch: Dispatch } } }) => r.data.data.dispatch;

export interface PaidExpense {
  category: string;
  item: string;
  amount: number;
}

export const dispatchApi = {
  day: async (date?: string): Promise<DaySheet> => {
    const { data } = await apiClient.get<{ data: DaySheet }>("/dispatches/day", { params: { date } });
    return data.data;
  },
  get: async (id: string): Promise<Dispatch> => one(await apiClient.get(`/dispatches/${id}`)),
  create: async (input: NewDispatch & { clientId: string }): Promise<{ queued: false; dispatch: Dispatch } | { queued: true }> => {
    const r = await submitWrite<{ data: { dispatch: Dispatch } }>({
      kind: "dispatch", method: "post", url: "/dispatches", body: input,
      label: `Load-out for ${input.repName}, ${input.lines.reduce((n, l) => n + l.loadedPacks, 0)} packs`,
    });
    return r.queued ? { queued: true } : { queued: false, dispatch: (r.data as { data: { dispatch: Dispatch } }).data.dispatch };
  },
  updateLines: async (id: string, lines: LineChange[], label = "Dispatch counts"): Promise<{ queued: false; dispatch: Dispatch } | { queued: true }> => {
    const r = await submitWrite<{ data: { dispatch: Dispatch } }>({
      kind: "dispatchLines", method: "put", url: `/dispatches/${id}/lines`, body: { lines, clientId: `lines-${id}-${Date.now()}` }, label, group: `dispatch-${id}`,
    });
    return r.queued ? { queued: true } : { queued: false, dispatch: (r.data as { data: { dispatch: Dispatch } }).data.dispatch };
  },
  /** Safe to send twice: the server says "already reconciled". With no signal it is kept and sent later. */
  reconcile: async (id: string, body: { cashCollected: number; transferCollected: number; credits?: CreditLine[]; expenses?: PaidExpense[]; overrideLimit?: boolean; notes?: string }, label = "Reconcile"): Promise<{ queued: false; dispatch: Dispatch } | { queued: true }> => {
    const r = await submitWrite<{ data: { dispatch: Dispatch } }>({
      kind: "reconcile", method: "post", url: `/dispatches/${id}/reconcile`, body: { ...body, clientId: `reconcile-${id}` }, label, group: `dispatch-${id}`,
    });
    return r.queued ? { queued: true } : { queued: false, dispatch: (r.data as { data: { dispatch: Dispatch } }).data.dispatch };
  },
  close: async (date: string, note?: string): Promise<void> => {
    await apiClient.post(`/dispatches/day/${date}/close`, { note });
  },
  reopen: async (date: string, reason: string): Promise<void> => {
    await apiClient.post(`/dispatches/day/${date}/reopen`, { reason });
  },
  /** Owner: applied at once. Manager: sent for approval. */
  correct: async (id: string, body: Correction): Promise<{ applied: boolean }> => {
    const { data } = await apiClient.post<{ data: { applied: boolean } }>(`/dispatches/${id}/corrections`, body);
    return data.data;
  },
  /** Tick a transfer once it is seen in the bank (or take the tick off). Works on a closed day. */
  confirmEntry: async (dispatchId: string, entryId: string, confirmed: boolean): Promise<void> => {
    await apiClient.post(`/dispatches/${dispatchId}/entries/${entryId}/confirm`, { confirmed });
  },
  cancel: async (id: string): Promise<Dispatch> => one(await apiClient.post(`/dispatches/${id}/cancel`)),
};
