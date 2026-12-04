import { apiClient } from "./client";
import { BusinessSettings } from "@/types";

export const settingsApi = {
  get: async (): Promise<BusinessSettings> => {
    const { data } = await apiClient.get<{ data: { settings: BusinessSettings } }>("/settings");
    return data.data.settings;
  },

  update: async (settings: {
    businessName: string;
    address: string;
    phone: string;
    email: string;
    receiptFooter: string;
    paymentDetails?: string;
  }): Promise<BusinessSettings> => {
    const { data } = await apiClient.put<{ data: { settings: BusinessSettings } }>("/settings", settings);
    return data.data.settings;
  },
};
