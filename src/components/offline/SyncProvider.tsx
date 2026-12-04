"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { apiClient } from "@/lib/api/client";
import { customerApi, locationsApi } from "@/lib/api";
import { saveCatalog } from "@/lib/offline/catalog";
import { clearIdentity, saveIdentity } from "@/lib/offline/identity";
import { listItems, isWaiting, releaseStuck } from "@/lib/offline/outbox";
import { onSynced, syncNow } from "@/lib/offline/sync";
import type { Category, Product } from "@/types";

const SYNC_EVERY_MS = 30_000;
const WARM_EVERY_MS = 5 * 60_000;

/** Fetch every active product (and the categories) and keep a copy on this device. */
async function warmCatalog() {
  const products: Product[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data } = await apiClient.get("/products", { params: { isActive: true, page, limit: 100 } });
    products.push(...data.data.products);
    if (page >= data.data.pagination.totalPages) break;
  }
  const cats = await apiClient.get<{ data: { categories: Category[] } }>("/categories");
  await saveCatalog(products, cats.data.data.categories);
}

/**
 * Keeps the offline machinery running while someone is signed in: remembers who they are, sends waiting
 * work whenever there is signal, and refreshes the copies kept for offline use.
 */
export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const warming = useRef(false);
  const lastWarm = useRef(0);

  useEffect(() => {
    if (!user) {
      clearIdentity();
      return;
    }
    saveIdentity({ userId: user.id, businessId: user.business?.id ?? "", name: user.name, role: user.role });
    const distribution = user.business?.mode === "DISTRIBUTION";

    const warm = async () => {
      // Not more than every 4 minutes: the server limits how often one address may ask
      if (warming.current || !navigator.onLine || Date.now() - lastWarm.current < 4 * 60_000) return;
      const pending = (await listItems()).some(isWaiting);
      if (pending) return; // the server's stock figures are not final until our waiting sales are in
      warming.current = true;
      try {
        await warmCatalog();
        lastWarm.current = Date.now();
        if (distribution) {
          // Pages that reps use with no signal: keep their data fresh in the saved copy
          await Promise.allSettled([
            qc.prefetchQuery({ queryKey: ["customers"], queryFn: () => customerApi.list() }),
            qc.prefetchQuery({ queryKey: ["customers", ""], queryFn: () => customerApi.list() }),
            qc.prefetchQuery({ queryKey: ["debtors"], queryFn: customerApi.debtors }),
            qc.prefetchQuery({ queryKey: ["locations"], queryFn: locationsApi.getAll }),
          ]);
        }
      } catch {
        /* offline or busy: try again later */
      } finally {
        warming.current = false;
      }
    };

    const tick = () => {
      void syncNow();
    };
    void releaseStuck().then(() => {
      tick();
      void warm();
    });

    const stopSynced = onSynced(() => {
      void qc.invalidateQueries(); // the server now has it: refresh what is on screen
      void warm();
    });
    const onOnline = () => {
      void syncNow({ manual: true }); // signal is back: do not wait out the backoff set while offline
      void warm();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") onOnline();
    };
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    const sync = setInterval(tick, SYNC_EVERY_MS);
    const refresh = setInterval(() => void warm(), WARM_EVERY_MS);
    return () => {
      stopSynced();
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(sync);
      clearInterval(refresh);
    };
  }, [user, qc]);

  return <>{children}</>;
}
