import { useQuery } from "@tanstack/react-query";
import { authApi } from "@/lib/api";
import type { Business } from "@/types";

export const BUSINESS_QUERY_KEY = ["business"] as const;

/**
 * The signed-in user's business and its mode. RETAIL until the owner switches to
 * DISTRIBUTION, so shops see no carton or location screens unless they ask for them.
 */
export function useBusiness() {
  const query = useQuery<Business | undefined>({
    queryKey: BUSINESS_QUERY_KEY,
    queryFn: async () => (await authApi.getCurrentUser()).data.user.business,
    staleTime: 5 * 60 * 1000,
  });
  return {
    business: query.data,
    isDistribution: query.data?.mode === "DISTRIBUTION",
    isLoading: query.isLoading,
  };
}
