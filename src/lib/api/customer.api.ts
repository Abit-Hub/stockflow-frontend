import { submitWrite } from "../offline/submit";
import { apiClient } from "./client";
import type { Customer, Debtors, Statement } from "@/types";

export interface CustomerInput {
  name: string;
  phone?: string | null;
  area?: string | null;
  creditLimit?: number | null;
  notes?: string | null;
}

export interface NewPayment {
  amount: number;
  method: "CASH" | "TRANSFER" | "POS";
  date?: string;
  note?: string;
  clientId?: string;
}

export const customerApi = {
  list: async (search?: string): Promise<Customer[]> => {
    const { data } = await apiClient.get<{ data: { customers: Customer[] } }>("/customers", { params: { search: search || undefined } });
    return data.data.customers;
  },
  create: async (input: CustomerInput): Promise<Customer> => {
    const { data } = await apiClient.post<{ data: { customer: Customer } }>("/customers", input);
    return data.data.customer;
  },
  update: async (id: string, input: Partial<CustomerInput> & { isActive?: boolean }): Promise<void> => {
    await apiClient.put(`/customers/${id}`, input);
  },
  statement: async (id: string): Promise<Statement> => {
    const { data } = await apiClient.get<{ data: Statement }>(`/customers/${id}/statement`);
    return data.data;
  },
  debtors: async (): Promise<Debtors> => {
    const { data } = await apiClient.get<{ data: Debtors }>("/customers/debtors");
    return data.data;
  },
  pay: async (id: string, input: NewPayment & { clientId: string }, who = "customer"): Promise<{ queued: boolean }> => {
    const r = await submitWrite({ kind: "payment", method: "post", url: `/customers/${id}/payments`, body: input, label: `Payment from ${who}, ₦${input.amount.toLocaleString("en-NG")}` });
    return { queued: r.queued };
  },
  /** Owner: applied at once. Manager: sent for approval. */
  voidPayment: async (paymentId: string, reason: string): Promise<{ applied: boolean }> => {
    const { data } = await apiClient.post<{ data: { applied: boolean } }>(`/customers/payments/${paymentId}/void`, { reason });
    return data.data;
  },
  /** What the customer owed before the book was entered. Owner only; one per customer. */
  openingBalance: async (id: string, input: { amount: number; date: string; note?: string }): Promise<void> => {
    await apiClient.post(`/customers/${id}/opening-balance`, input);
  },
  /** The owner opened the WhatsApp link: remember when. */
  reminded: async (id: string): Promise<void> => {
    await apiClient.post(`/customers/${id}/reminded`, {});
  },
};
