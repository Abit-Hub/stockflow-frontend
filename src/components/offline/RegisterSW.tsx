"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui";

/** Registers the service worker (production only) and offers a reload when a new version is ready. */
export function RegisterSW() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let reloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (reloading) return;
      reloading = true;
      location.reload();
    });
    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const w = reg.installing;
          w?.addEventListener("statechange", () => {
            if (w.state === "installed" && navigator.serviceWorker.controller) setWaiting(w);
          });
        });
      })
      .catch(() => undefined);
  }, []);

  if (!waiting) return null;
  return (
    <div role="status" className="fixed inset-x-3 bottom-3 z-50 flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3 shadow-card sm:left-auto sm:max-w-sm">
      <span>A new version is ready.</span>
      <Button size="sm" onClick={() => waiting.postMessage("skip-waiting")}>
        Reload
      </Button>
    </div>
  );
}
