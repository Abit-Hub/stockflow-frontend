import { apiClient } from "./client";
import type { MaterialPurchase, ProductionBatch, RawMaterial } from "@/types";

export const productionApi = {
  materials: async (): Promise<RawMaterial[]> => {
    const { data } = await apiClient.get<{ data: { materials: RawMaterial[] } }>("/production/materials");
    return data.data.materials;
  },
  addMaterial: async (input: { name: string; unit: string; isMain?: boolean; reorderLevel?: number | null }) => {
    const { data } = await apiClient.post<{ data: { material: RawMaterial } }>("/production/materials", input);
    return data.data.material;
  },
  updateMaterial: async (id: string, input: { name?: string; reorderLevel?: number | null; isActive?: boolean }) => {
    const { data } = await apiClient.put<{ data: { material: RawMaterial } }>(`/production/materials/${id}`, input);
    return data.data.material;
  },
  purchases: async (): Promise<MaterialPurchase[]> => {
    const { data } = await apiClient.get<{ data: { purchases: MaterialPurchase[] } }>("/production/purchases", { params: { limit: 20 } });
    return data.data.purchases;
  },
  buy: async (input: { clientId: string; materialId: string; locationId?: string; qty: number; unitCost: number; supplier?: string; date?: string }) => {
    const { data } = await apiClient.post<{ data: { purchase: MaterialPurchase } }>("/production/purchases", input);
    return data.data.purchase;
  },
  voidPurchase: async (id: string, reason: string) => {
    await apiClient.post(`/production/purchases/${id}/void`, { reason });
  },
  batches: async (): Promise<ProductionBatch[]> => {
    const { data } = await apiClient.get<{ data: { batches: ProductionBatch[] } }>("/production/batches", { params: { limit: 20 } });
    return data.data.batches;
  },
  batch: async (id: string): Promise<ProductionBatch> => {
    const { data } = await apiClient.get<{ data: { batch: ProductionBatch } }>(`/production/batches/${id}`);
    return data.data.batch;
  },
  makeBatch: async (input: {
    clientId: string; locationId?: string; date?: string; otherCosts?: number; note?: string;
    inputs: { materialId: string; qty: number }[]; outputs: { productId: string; packs: number }[];
  }): Promise<ProductionBatch> => {
    const { data } = await apiClient.post<{ data: { batch: ProductionBatch } }>("/production/batches", input);
    return data.data.batch;
  },
  voidBatch: async (id: string, reason: string): Promise<ProductionBatch> => {
    const { data } = await apiClient.post<{ data: { batch: ProductionBatch } }>(`/production/batches/${id}/void`, { reason });
    return data.data.batch;
  },
};
