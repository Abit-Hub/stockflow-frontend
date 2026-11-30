import { useQuery } from "@tanstack/react-query";
import { settingsApi } from "@/lib/api";
import { BusinessSettings } from "@/types";

export const SETTINGS_QUERY_KEY = ["settings"] as const;

// Shown only if settings can't be loaded, so a receipt can still be printed
export const FALLBACK_SETTINGS: BusinessSettings = {
  businessName: "Receipt",
  address: null,
  phone: null,
  email: null,
  receiptFooter: "Thank you for your business!",
};

export function useSettings() {
  const query = useQuery({
    queryKey: SETTINGS_QUERY_KEY,
    queryFn: settingsApi.get,
    staleTime: 5 * 60 * 1000,
  });

  return {
    settings: query.data ?? FALLBACK_SETTINGS,
    isLoading: query.isLoading,
  };
}
