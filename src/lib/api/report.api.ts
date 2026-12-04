import { apiClient } from "./client";
import type { GroupBy, Report } from "@/types";

export const reportApi = {
  summary: async (from: string, to: string, groupBy: GroupBy, locationId?: string): Promise<Report> => {
    const { data } = await apiClient.get<{ data: Report }>("/reports/summary", { params: { from, to, groupBy, locationId: locationId || undefined } });
    return data.data;
  },
  /** Downloads through the API client so the sign-in token is sent. */
  downloadCsv: async (path: "summary.csv" | "day.csv", params: Record<string, string>, filename: string) => {
    const { data } = await apiClient.get<Blob>(`/reports/${path}`, { params, responseType: "blob" });
    const url = URL.createObjectURL(data);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  },
};
