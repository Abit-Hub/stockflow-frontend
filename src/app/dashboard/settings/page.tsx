"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { settingsApi } from "@/lib/api";
import { SETTINGS_QUERY_KEY } from "@/hooks/useSettings";
import { getApiError } from "@/lib/utils";
import { useToast } from "@/components/ui/Toast";

interface FormState {
  businessName: string;
  address: string;
  phone: string;
  email: string;
  receiptFooter: string;
}

const inputClass =
  "w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500";

import Receipt from "@/components/Receipt";
import type { Sale } from "@/types";

const SAMPLE_SALE: Sale = {
  id: "sample",
  invoiceNumber: "INV-0001",
  subtotal: "5100",
  discount: "100",
  discountType: "AMOUNT",
  total: "5000",
  paymentMethod: "CASH",
  amountTendered: "5000",
  changeGiven: "0",
  isVoid: false,
  createdAt: new Date().toISOString(),
  cashier: { id: "c", name: "Cashier" },
  items: [
    { id: "1", quantity: 2, unitPrice: "1800", unitCost: "0", subtotal: "3600", product: { id: "a", name: "Peak Milk Tin 400g", sku: "" } },
    { id: "2", quantity: 1, unitPrice: "1500", unitCost: "0", subtotal: "1500", product: { id: "b", name: "Golden Penny Semovita 2kg", sku: "" } },
  ],
};

export default function SettingsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: SETTINGS_QUERY_KEY,
    queryFn: settingsApi.get,
    enabled: user?.role === "OWNER",
  });

  useEffect(() => {
    if (user && user.role !== "OWNER") router.replace("/dashboard");
  }, [user, router]);

  // Fill the form once, when the saved values first arrive
  useEffect(() => {
    if (data && !form) {
      setForm({
        businessName: data.businessName,
        address: data.address ?? "",
        phone: data.phone ?? "",
        email: data.email ?? "",
        receiptFooter: data.receiptFooter,
      });
    }
  }, [data, form]);

  const set = (field: keyof FormState) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => setForm((f) => (f ? { ...f, [field]: e.target.value } : f));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const saved = await settingsApi.update(form);
      queryClient.setQueryData(SETTINGS_QUERY_KEY, saved);
      toast.success("Settings saved");
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  if (isLoading || (!form && !error)) return <p className="text-gray-500">Loading settings...</p>;

  if (error || !form) {
    return (
      <div className="p-3 bg-red-50 border border-red-200 rounded-md text-sm text-red-600">
        Could not load settings.{" "}
        <button className="underline" onClick={() => refetch()}>Retry</button>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-600">Your business details, shown on every printed receipt.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 items-start">
        <form onSubmit={save} className="bg-white p-6 rounded-lg shadow space-y-4">
          <div>
            <label htmlFor="businessName" className="block text-sm font-medium text-gray-700 mb-1">
              Business name
            </label>
            <input id="businessName" required minLength={2} maxLength={80}
              value={form.businessName} onChange={set("businessName")} className={inputClass} />
          </div>

          <div>
            <label htmlFor="address" className="block text-sm font-medium text-gray-700 mb-1">
              Address
            </label>
            <input id="address" maxLength={200} value={form.address} onChange={set("address")}
              placeholder="12 Market Road, Lagos" className={inputClass} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-1">
                Phone
              </label>
              <input id="phone" maxLength={30} value={form.phone} onChange={set("phone")}
                placeholder="0803 000 0000" className={inputClass} />
            </div>
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                Email
              </label>
              <input id="email" type="email" value={form.email} onChange={set("email")}
                placeholder="shop@example.com" className={inputClass} />
            </div>
          </div>

          <div>
            <label htmlFor="receiptFooter" className="block text-sm font-medium text-gray-700 mb-1">
              Receipt footer
            </label>
            <textarea id="receiptFooter" rows={4} maxLength={300}
              value={form.receiptFooter} onChange={set("receiptFooter")}
              placeholder={"Thank you for your business!\nGoods sold are not returnable"}
              className={inputClass} />
            <p className="mt-1 text-xs text-gray-500">
              One line per row. The first line is shown in bold. {form.receiptFooter.length}/300
            </p>
          </div>

          <button disabled={saving}
            className="px-5 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400">
            {saving ? "Saving..." : "Save settings"}
          </button>
        </form>

        {/* Live receipt preview */}
        <div className="bg-white p-6 rounded-lg shadow">
          <p className="text-sm font-medium text-gray-700 mb-3">Receipt preview</p>
          <div className="overflow-x-auto rounded-md bg-gray-50 p-3">
            <div className="w-fit mx-auto shadow">
              <Receipt sale={SAMPLE_SALE} settings={{ ...form, businessName: form.businessName || "Your business" }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
