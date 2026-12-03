import { apiClient } from "./client";
import type { AuditEntry, EditRequest } from "@/types";

export interface Names {
  [productId: string]: string;
}

export const reviewApi = {
  requests: async (status?: EditRequest["status"]): Promise<{ requests: EditRequest[]; products: Names }> => {
    const { data } = await apiClient.get<{ data: { requests: EditRequest[]; products: Names } }>("/edit-requests", { params: { status, limit: 50 } });
    return data.data;
  },
  pendingCount: async (): Promise<number> => {
    const { data } = await apiClient.get<{ data: { count: number } }>("/edit-requests/pending-count");
    return data.data.count;
  },
  approve: async (id: string): Promise<void> => {
    await apiClient.post(`/edit-requests/${id}/approve`, {});
  },
  reject: async (id: string, note: string): Promise<void> => {
    await apiClient.post(`/edit-requests/${id}/reject`, { note });
  },
  history: async (entityType: string, entityId: string): Promise<{ entries: AuditEntry[]; products: Names }> => {
    const { data } = await apiClient.get<{ data: { entries: AuditEntry[]; products: Names } }>("/audit", { params: { entityType, entityId } });
    return data.data;
  },
  recent: async (): Promise<{ entries: AuditEntry[]; products: Names }> => {
    const { data } = await apiClient.get<{ data: { entries: AuditEntry[]; products: Names } }>("/audit/recent");
    return data.data;
  },
};
