import { apiClient } from "./client";
import type { Transfer, TransferStatus } from "@/types";

export const transferApi = {
  list: async (params?: { status?: TransferStatus; page?: number }) => {
    const { data } = await apiClient.get<{ data: { transfers: Transfer[]; pagination: { total: number; pages: number } } }>("/transfers", { params });
    return data.data;
  },
  get: async (id: string): Promise<Transfer> => {
    const { data } = await apiClient.get<{ data: { transfer: Transfer } }>(`/transfers/${id}`);
    return data.data.transfer;
  },
  send: async (input: { clientId: string; fromLocationId: string; toLocationId: string; note?: string; lines: { productId: string; packs: number }[] }): Promise<Transfer> => {
    const { data } = await apiClient.post<{ data: { transfer: Transfer } }>("/transfers", input);
    return data.data.transfer;
  },
  receive: async (id: string, input: { lines?: { productId: string; packs: number }[]; note?: string }): Promise<Transfer> => {
    const { data } = await apiClient.post<{ data: { transfer: Transfer } }>(`/transfers/${id}/receive`, input);
    return data.data.transfer;
  },
  cancel: async (id: string): Promise<Transfer> => {
    const { data } = await apiClient.post<{ data: { transfer: Transfer } }>(`/transfers/${id}/cancel`);
    return data.data.transfer;
  },
};
