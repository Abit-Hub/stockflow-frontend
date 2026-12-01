"use client";

import { useAuth } from "@/hooks/useAuth";
import { useRouter, usePathname } from "next/navigation";
import { useEffect } from "react";
import ErrorBoundary from "@/components/ErrorBoundary";
import { AppShell } from "@/components/shell/AppShell";
import { PageLoader } from "@/components/ui";
import { DARK_MODE_IN_APP, useForceLight } from "@/components/ThemeProvider";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading, isAuthenticated, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  useForceLight(!DARK_MODE_IN_APP);

  // Cashiers (TECHNICIAN) have no dashboard home: send them to the point of sale
  useEffect(() => {
    if (!isLoading && user && user.role === "TECHNICIAN" && pathname === "/dashboard") {
      router.replace("/dashboard/pos");
    }
  }, [isLoading, user, pathname, router]);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push(`/login?from=${encodeURIComponent(pathname)}`);
    }
  }, [isLoading, isAuthenticated, router, pathname]);

  if (isLoading) {
    return (
      <div className="grid min-h-dvh place-items-center bg-background">
        <PageLoader label="Loading your shop" />
      </div>
    );
  }

  if (!isAuthenticated || !user) return null;

  // Cashiers are redirected above; render nothing for that one frame
  if (user.role === "TECHNICIAN" && pathname === "/dashboard") return null;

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
