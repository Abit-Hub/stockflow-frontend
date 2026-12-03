import { apiClient } from "./client";
import type { Expense, ExpenseCategory } from "@/types";

export const CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: "FUEL", label: "Fuel" },
  { value: "VEHICLE_REPAIR", label: "Vehicle repair" },
  { value: "OFFICE", label: "Office" },
  { value: "LABOUR", label: "Loading / labour" },
  { value: "OTHER", label: "Other" },
];
export const categoryLabel = (c: string) => CATEGORIES.find((x) => x.value === c)?.label ?? c;

export interface NewExpense {
  date: string;
  category: ExpenseCategory;
  item: string;
  amount: number;
  note?: string;
  clientId?: string;
}

export interface ExpenseEdit {
  category?: ExpenseCategory;
  item?: string;
  amount?: number;
  note?: string | null;
  reason: string;
}

export const expenseApi = {
  create: async (input: NewExpense): Promise<Expense> => {
    const { data } = await apiClient.post<{ data: { expense: Expense } }>("/expenses", input);
    return data.data.expense;
  },
  /** Owner: applied at once. Manager: sent for approval. */
  update: async (id: string, body: ExpenseEdit): Promise<{ applied: boolean }> => {
    const { data } = await apiClient.put<{ data: { applied: boolean } }>(`/expenses/${id}`, body);
    return data.data;
  },
  void: async (id: string, reason: string): Promise<{ applied: boolean }> => {
    const { data } = await apiClient.post<{ data: { applied: boolean } }>(`/expenses/${id}/void`, { reason });
    return data.data;
  },
};
