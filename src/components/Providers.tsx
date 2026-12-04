"use client";

import { onlineManager, QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { useState } from "react";
import { AuthProvider } from "@/context/AuthContext";
import { ToastProvider } from "@/components/ui/Toast";
import { ThemeProvider } from "@/components/ThemeProvider";
import { SyncProvider } from "@/components/offline/SyncProvider";
import { queryPersister } from "@/lib/offline/queryCache";

const WEEK = 7 * 24 * 60 * 60 * 1000;

// React Query assumes it is online until an "offline" event arrives, which never comes if the app is opened with no signal
if (typeof window !== "undefined") onlineManager.setOnline(navigator.onLine);

export default function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        // With no network a query pauses and keeps showing its saved copy; mutations always try (the outbox catches failures)
        defaultOptions: { queries: { gcTime: WEEK, retry: 1 }, mutations: { networkMode: "always" } },
      }),
  );

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{ persister: queryPersister, maxAge: WEEK, buster: "v1" }}
    >
      <ThemeProvider>
        <AuthProvider>
          <SyncProvider>
            <ToastProvider>{children}</ToastProvider>
          </SyncProvider>
        </AuthProvider>
      </ThemeProvider>
    </PersistQueryClientProvider>
  );
}
