import { classify } from '../offline/classify';
import { filterLocal, loadProducts, overlayPending, pendingSold } from '../offline/catalog';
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
    try {
      const { data } = await apiClient.get<ProductsResponse>('/products', { params });
      // Packs promised to sales still waiting to be sent are not on the shelf any more
      return { ...data, data: { ...data.data, products: overlayPending(data.data.products, await pendingSold()) } };
    } catch (err) {
      if (classify(err).kind !== 'network') throw err;
      // No signal: answer from the copy kept on this device
      const saved = await loadProducts();
      if (!saved) throw err;
      const page = params?.page ?? 1;
      const limit = params?.limit ?? 20;
      let list = filterLocal(overlayPending(saved.items, await pendingSold()), { search: params?.search, categoryId: params?.categoryId });
      if (params?.isActive !== undefined) list = list.filter((p) => p.isActive === params.isActive);
      return {
        success: true,
        data: {
          products: list.slice((page - 1) * limit, page * limit),
          pagination: { total: list.length, page, limit, totalPages: Math.max(1, Math.ceil(list.length / limit)) },
        },
      } as ProductsResponse;
    }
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
    try {
      const { data } = await apiClient.get(`/products/barcode/${encodeURIComponent(barcode)}`);
      return data;
    } catch (err) {
      if (classify(err).kind !== 'network') throw err;
      const saved = await loadProducts();
      const found = saved && overlayPending(saved.items, await pendingSold()).find((p) => p.barcode === barcode || p.sku === barcode);
      if (!found) throw err;
      return { success: true, data: { product: found } };
    }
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