"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { settingsApi } from "@/lib/api";
import { SETTINGS_QUERY_KEY } from "@/hooks/useSettings";
import { getApiError } from "@/lib/utils";
import { Alert, Button, Card, Field, Input, PageHeader, Skeleton, Textarea, useToast } from "@/components/ui";

interface FormState {
  businessName: string;
  address: string;
  phone: string;
  email: string;
  receiptFooter: string;
  paymentDetails: string;
}

import Receipt from "@/components/Receipt";
import { BusinessTypeCard, LocationsCard } from "@/components/settings/BusinessCards";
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
        paymentDetails: data.paymentDetails ?? "",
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

  if (isLoading || (!form && !error)) return <Skeleton className="h-96 rounded-lg" />;

  if (error || !form) {
    return (
      <Alert tone="danger" title="Could not load settings" onRetry={() => refetch()}>
        {getApiError(error)}
      </Alert>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Settings" description="Your business details, printed at the top of every receipt." />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <form onSubmit={save} className="space-y-4">
            <Field label="Business name" required>
              <Input required minLength={2} maxLength={80} value={form.businessName} onChange={set("businessName")} />
            </Field>
            <Field label="Address">
              <Input maxLength={200} value={form.address} onChange={set("address")} placeholder="12 Market Road, Lagos" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Phone">
                <Input type="tel" inputMode="tel" maxLength={30} value={form.phone} onChange={set("phone")} placeholder="0803 000 0000" />
              </Field>
              <Field label="Email">
                <Input type="email" value={form.email} onChange={set("email")} placeholder="shop@example.com" />
              </Field>
            </div>
            <Field label="Receipt footer" hint={`One line per row. The first line is bold. ${form.receiptFooter.length}/300`}>
              <Textarea rows={4} maxLength={300} value={form.receiptFooter} onChange={set("receiptFooter")} />
            </Field>
            <Field label="Payment details for reminders" hint="Added to the WhatsApp message you send to customers who owe. For example: Pay to GTBank 0123456789, Asepsis Ltd.">
              <Input maxLength={200} value={form.paymentDetails} onChange={set("paymentDetails")} />
            </Field>
            <Button type="submit" loading={saving}>
              Save settings
            </Button>
          </form>
        </Card>

        <div className="space-y-6">
          <BusinessTypeCard />
          <LocationsCard />
        </div>

        <Card className="p-5">
          <h2 className="font-display text-lg font-bold">Receipt preview</h2>
          <p className="mb-3 text-muted-foreground">Updates as you type. This is how it prints on an 80mm roll.</p>
          <div className="overflow-x-auto rounded-md bg-surface-2 p-3">
            <div className="mx-auto w-fit shadow-card">
              <Receipt sale={SAMPLE_SALE} settings={{ ...form, businessName: form.businessName || "Your business" }} />
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
