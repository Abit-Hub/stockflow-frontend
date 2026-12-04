import { classify } from '../offline/classify';
import { loadCategories } from '../offline/catalog';
import { apiClient } from './client';
import { ApiResponse, Category } from '@/types';

export const categoriesApi = {
  getAll: async (): Promise<ApiResponse<{ categories: Category[] }>> => {
    try {
      const { data } = await apiClient.get<ApiResponse<{ categories: Category[] }>>('/categories');
      return data;
    } catch (err) {
      if (classify(err).kind !== 'network') throw err;
      const saved = await loadCategories();
      if (!saved) throw err;
      return { success: true, data: { categories: saved.items } } as ApiResponse<{ categories: Category[] }>;
    }
  },

  getById: async (id: string): Promise<ApiResponse<{ category: Category }>> => {
    const { data } = await apiClient.get<ApiResponse<{ category: Category }>>(`/categories/${id}`);
    return data;
  },

  create: async (categoryData: { name: string; code: string }): Promise<ApiResponse<{ category: Category }>> => {
    const { data } = await apiClient.post<ApiResponse<{ category: Category }>>('/categories', categoryData);
    return data;
  },

  update: async (
    id: string,
    categoryData: { name?: string; code?: string }
  ): Promise<ApiResponse<{ category: Category }>> => {
    const { data } = await apiClient.put<ApiResponse<{ category: Category }>>(`/categories/${id}`, categoryData);
    return data;
  },

  delete: async (id: string): Promise<ApiResponse<{ message: string }>> => {
    const { data } = await apiClient.delete<ApiResponse<{ message: string }>>(`/categories/${id}`);
    return data;
  },
};
