import { apiClient } from './client';
import { ApiResponse, PaginationMeta, StockLog } from '@/types';

export const stockApi = {
  adjust: async (adjustmentData: {
    productId: string;
    quantity: number;
    type: 'IN' | 'OUT' | 'ADJUSTMENT';
    reason: string;
    notes?: string;
  }): Promise<ApiResponse<{ log: StockLog }>> => {
    const { data } = await apiClient.post<ApiResponse<{ log: StockLog }>>('/stock/adjust', adjustmentData);
    return data;
  },

  restock: async (restockData: {
    productId: string;
    quantity: number;
    costPrice?: number;
    notes?: string;
  }): Promise<ApiResponse<{ log: StockLog }>> => {
    const { data } = await apiClient.post<ApiResponse<{ log: StockLog }>>('/stock/restock', restockData);
    return data;
  },

  getLogs: async (params?: {
    productId?: string;
    startDate?: string;
    endDate?: string;
    type?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<ApiResponse<{ logs: StockLog[]; pagination: PaginationMeta }>> => {
    const { data } = await apiClient.get<ApiResponse<{ logs: StockLog[]; pagination: PaginationMeta }>>('/stock/logs', { params });
    return data;
  },

  getProductHistory: async (productId: string): Promise<ApiResponse<{ logs: StockLog[] }>> => {
    const { data } = await apiClient.get<ApiResponse<{ logs: StockLog[] }>>(`/stock/logs/${productId}`);
    return data;
  },
};
