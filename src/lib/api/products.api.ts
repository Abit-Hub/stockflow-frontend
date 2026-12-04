import { apiClient } from './client';
import { Product, ProductPriceEntry } from '@/types';

interface ProductsResponse {
  success: boolean;
  data: {
    products: Product[];
    pagination: {
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    };
  };
}

interface CreateProductData {
  name: string;
  description?: string;
  categoryId: string;
  costPrice: number;
  sellingPrice: number;
  quantity: number;
  reorderLevel?: number;
  packsPerCarton?: number | null;
  packWeightGrams?: number | null;
  imageUrl?: string;
}

export const productsApi = {
  /**
   * Get all products with filters
   */
  getAll: async (params?: {
    categoryId?: string;
    search?: string;
    isActive?: boolean;
    lowStock?: boolean;
    page?: number;
    limit?: number;
  }): Promise<ProductsResponse> => {
    const { data } = await apiClient.get('/products', { params });
    return data;
  },

  /**
   * Get low stock products
   */
  getLowStock: async (): Promise<{ success: boolean; data: { products: Product[]; count: number } }> => {
    const { data } = await apiClient.get('/products/low-stock');
    return data;
  },

  /**
   * Get product by ID
   */
  getById: async (id: string): Promise<{ success: boolean; data: { product: Product } }> => {
    const { data } = await apiClient.get(`/products/${id}`);
    return data;
  },

  /**
   * Every price the product has had, newest first (owner and manager)
   */
  getPrices: async (id: string): Promise<ProductPriceEntry[]> => {
    const { data } = await apiClient.get(`/products/${id}/prices`);
    return data.data.prices;
  },

  /**
   * Create product
   */
  create: async (productData: CreateProductData): Promise<{ success: boolean; data: { product: Product } }> => {
    const { data } = await apiClient.post('/products', productData);
    return data;
  },

  /**
 * Search product by barcode
 */
  searchByBarcode: async (barcode: string): Promise<{ success: boolean; data: { product: Product } }> => {
    const { data } = await apiClient.get(`/products/barcode/${encodeURIComponent(barcode)}`);
    return data;
  },

  /**
   * Update product
   */
  update: async (
    id: string,
    productData: Partial<CreateProductData> & { isActive?: boolean }
  ): Promise<{ success: boolean; data: { product: Product } }> => {
    const { data } = await apiClient.put(`/products/${id}`, productData);
    return data;
  },

  /**
   * Delete product (soft delete)
   */
  delete: async (id: string): Promise<{ success: boolean; message: string }> => {
    const { data } = await apiClient.delete(`/products/${id}`);
    return data;
  },
};