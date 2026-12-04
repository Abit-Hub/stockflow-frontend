import { apiClient } from "./client";
import type { DaySheet, Dispatch } from "@/types";

export interface NewDispatch {
  date?: string;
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

export const dispatchApi = {
  day: async (date?: string): Promise<DaySheet> => {
    const { data } = await apiClient.get<{ data: DaySheet }>("/dispatches/day", { params: { date } });
    return data.data;
  },
  get: async (id: string): Promise<Dispatch> => one(await apiClient.get(`/dispatches/${id}`)),
  create: async (input: NewDispatch): Promise<Dispatch> => one(await apiClient.post("/dispatches", input)),
  updateLines: async (id: string, lines: LineChange[]): Promise<Dispatch> =>
    one(await apiClient.put(`/dispatches/${id}/lines`, { lines })),
  reconcile: async (id: string, body: { cashCollected: number; transferCollected: number; credits?: CreditLine[]; overrideLimit?: boolean; notes?: string }): Promise<Dispatch> =>
    one(await apiClient.post(`/dispatches/${id}/reconcile`, body)),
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
  cancel: async (id: string): Promise<Dispatch> => one(await apiClient.post(`/dispatches/${id}/cancel`)),
};
