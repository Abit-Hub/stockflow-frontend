"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Plus, Users } from "lucide-react";
import { customerApi } from "@/lib/api";
import { useDebounce } from "@/hooks/useDebounce";
import { formatNaira } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import { CustomerForm } from "@/components/customers/CustomerForm";
import { Alert, Badge, Button, Card, EmptyState, PageHeader, SearchInput, Skeleton } from "@/components/ui";

export default function CustomersPage() {
  const [search, setSearch] = useState("");
  const q = useDebounce(search);
  const [adding, setAdding] = useState(false);
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["customers", q], queryFn: () => customerApi.list(q.trim() || undefined) });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customers"
        description="The shops and people you sell to, and what each one owes."
        actions={<Button onClick={() => setAdding(true)}><Plus /> New customer</Button>}
      />
      <SearchInput aria-label="Search customers" placeholder="Search by name, area or phone" value={search} onChange={setSearch} />
      {error && <Alert tone="danger" title="Could not load customers" onRetry={() => refetch()}>{getApiError(error)}</Alert>}
      {isLoading && <Skeleton className="h-48 rounded-lg" />}
      {data && data.length === 0 && (
        <EmptyState icon={<Users />} title={q ? "No customers match" : "No customers yet"} hint={q ? "Try another name or number." : "Add the shops you sell to, so you can give them goods on credit."} />
      )}
      <ul className="space-y-2">
        {data?.map((c) => (
          <li key={c.id}>
            <Link href={`/dashboard/customers/${c.id}`} className="block">
              <Card className="flex flex-wrap items-center justify-between gap-3 p-4 transition-colors hover:bg-surface-2">
                <div className="min-w-0">
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-sm text-muted-foreground">{[c.area, c.phone ? `+${c.phone}` : null].filter(Boolean).join(" · ") || "No details yet"}</p>
                </div>
                {c.balance > 0 ? (
                  <div className="text-right tabular-nums">
                    <p className="font-semibold">{formatNaira(c.balance)}</p>
                    <Badge tone={c.daysOwing > 60 ? "danger" : c.daysOwing > 30 ? "warning" : "neutral"}>owing {c.daysOwing} {c.daysOwing === 1 ? "day" : "days"}</Badge>
                  </div>
                ) : (
                  <Badge tone="success">Owes nothing</Badge>
                )}
              </Card>
            </Link>
          </li>
        ))}
      </ul>
      {adding && <CustomerForm onClose={() => setAdding(false)} />}
    </div>
  );
}
