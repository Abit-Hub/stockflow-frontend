import { apiClient } from "./client";
import type { Business, BusinessMode, Location } from "@/types";

export const locationsApi = {
  getAll: async (): Promise<Location[]> => {
    const { data } = await apiClient.get<{ data: { locations: Location[] } }>("/locations");
    return data.data.locations;
  },
  create: async (name: string): Promise<Location> => {
    const { data } = await apiClient.post<{ data: { location: Location } }>("/locations", { name });
    return data.data.location;
  },
  update: async (id: string, patch: { name?: string; isActive?: boolean; isDefault?: true }): Promise<Location> => {
    const { data } = await apiClient.patch<{ data: { location: Location } }>(`/locations/${id}`, patch);
    return data.data.location;
  },
};

export const businessApi = {
  setMode: async (mode: BusinessMode): Promise<Business> => {
    const { data } = await apiClient.put<{ data: { business: Business } }>("/business", { mode });
    return data.data.business;
  },
};
