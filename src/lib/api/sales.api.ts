import { apiClient } from './client';
import { ApiResponse, PaginationMeta, Sale, SaleSummary } from '@/types';

interface SaleItem {
  productId: string;
  quantity: number;
}

interface CreateSaleData {
  items: SaleItem[];
  discount?: number;
  discountType?: 'AMOUNT' | 'PERCENTAGE';
  paymentMethod: 'CASH' | 'TRANSFER' | 'POS' | 'CREDIT';
  /** Paid now; less than the total leaves the rest owing on the customer's account */
  amountPaid?: number;
  customerId?: string;
  /** Owner only */
  overrideLimit?: boolean;
  /** Cash sales only: cash the customer handed over */
  amountTendered?: number;
  customerName?: string;
  customerPhone?: string;
  notes?: string;
}

export const salesApi = {
  create: async (saleData: CreateSaleData): Promise<ApiResponse<{ sale: Sale }>> => {
    const { data } = await apiClient.post<ApiResponse<{ sale: Sale }>>('/sales', saleData);
    return data;
  },

  getAll: async (params?: {
    startDate?: string;
    endDate?: string;
    paymentMethod?: string;
    cashierId?: string;
    search?: string;
    status?: 'active' | 'void' | 'all';
    page?: number;
    limit?: number;
  }): Promise<ApiResponse<{ sales: Sale[]; pagination: PaginationMeta }>> => {
    const { data } = await apiClient.get<ApiResponse<{ sales: Sale[]; pagination: PaginationMeta }>>('/sales', { params });
    return data;
  },

  getSummary: async (params?: { startDate?: string; endDate?: string }): Promise<ApiResponse<SaleSummary>> => {
    const { data } = await apiClient.get<ApiResponse<SaleSummary>>('/sales/summary', { params });
    return data;
  },

  getById: async (id: string): Promise<ApiResponse<{ sale: Sale }>> => {
    const { data } = await apiClient.get<ApiResponse<{ sale: Sale }>>(`/sales/${id}`);
    return data;
  },

  void: async (id: string, reason: string): Promise<{ success: boolean; message: string }> => {
    const { data } = await apiClient.post<{ success: boolean; message: string }>(`/sales/${id}/void`, { reason });
    return data;
  },
};
