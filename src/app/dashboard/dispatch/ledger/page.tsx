"use client";

import { useAuth } from "@/hooks/useAuth";
import { useBusiness } from "@/hooks/useBusiness";
import { LedgerIntake } from "@/components/dispatch/LedgerIntake";
import { Alert, Skeleton } from "@/components/ui";

export default function LedgerIntakePage() {
  const { user } = useAuth();
  const { isDistribution, isLoading } = useBusiness();

  if (isLoading) return <Skeleton className="h-64 rounded-lg" />;
  if (!isDistribution) {
    return <Alert tone="info" title="Ledger photos are for distribution businesses">{user?.role === "OWNER" ? "Switch to Distribution under Settings first." : "Ask the owner to switch the business to Distribution."}</Alert>;
  }
  if (user?.role !== "OWNER" && user?.role !== "MANAGER") return <Alert tone="info">Ask the owner or a manager to record the day from the ledger.</Alert>;
  return <LedgerIntake />;
}
