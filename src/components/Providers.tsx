"use client";

import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { useState } from "react";
import { AuthProvider } from "@/context/AuthContext";
import { ToastProvider } from "@/components/ui/Toast";
import { ThemeProvider } from "@/components/ThemeProvider";
import { SyncProvider } from "@/components/offline/SyncProvider";
import { queryPersister } from "@/lib/offline/queryCache";

const WEEK = 7 * 24 * 60 * 60 * 1000;

export default function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        // offlineFirst: show the saved copy at once, and try the network without giving up when there is none
        defaultOptions: { queries: { gcTime: WEEK, networkMode: "offlineFirst", retry: 1 }, mutations: { networkMode: "always" } },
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
