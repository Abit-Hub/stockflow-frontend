"use client";

import { useAuth } from "@/hooks/useAuth";
import { useRouter, usePathname } from "next/navigation";
import { useEffect } from "react";
import { useBusiness } from "@/hooks/useBusiness";
import ErrorBoundary from "@/components/ErrorBoundary";
import { AppShell } from "@/components/shell/AppShell";
import { PageLoader } from "@/components/ui";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading, isAuthenticated, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { isDistribution, isLoading: loadingBusiness } = useBusiness();

  // A shop's cashier has no dashboard home: send them to the point of sale. A distribution cashier has a home of his own.
  const toPos = !!user && user.role === "TECHNICIAN" && !isDistribution && pathname === "/dashboard";
  useEffect(() => {
    if (!isLoading && !loadingBusiness && toPos) router.replace("/dashboard/pos");
  }, [isLoading, loadingBusiness, toPos, router]);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push(`/login?from=${encodeURIComponent(pathname)}`);
    }
  }, [isLoading, isAuthenticated, router, pathname]);

  if (isLoading || (user?.role === "TECHNICIAN" && loadingBusiness)) {
    return (
      <div className="grid min-h-dvh place-items-center bg-background">
        <PageLoader label="Loading your shop" />
      </div>
    );
  }

  if (!isAuthenticated || !user) return null;

  // A shop's cashier is redirected above; render nothing for that one frame
  if (toPos) return null;

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <AppShell user={user} onLogout={handleLogout}>
      <ErrorBoundary>{children}</ErrorBoundary>
    </AppShell>
  );
}
