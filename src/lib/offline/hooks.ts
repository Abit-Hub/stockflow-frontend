"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { getSyncState, subscribeSyncState, type SyncState } from "./sync";
import { isWaiting, listItems, needsAttention, subscribe, type OutboxItem } from "./outbox";

/** Everything in the outbox, kept fresh. */
export function useOutbox() {
  const [items, setItems] = useState<OutboxItem[]>([]);
  const refresh = useCallback(() => {
    listItems().then(setItems).catch(() => undefined);
  }, []);
  useEffect(() => {
    refresh();
    return subscribe(refresh);
  }, [refresh]);
  return { items, waiting: items.filter(isWaiting), attention: items.filter(needsAttention), synced: items.filter((i) => i.status === "synced") };
}

export function useSyncState(): SyncState {
  return useSyncExternalStore(subscribeSyncState, getSyncState, () => "idle" as SyncState);
}

/** True when the browser says there is no network, or a request just failed with no answer. */
export function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const set = () => setOnline(navigator.onLine);
    set();
    window.addEventListener("online", set);
    window.addEventListener("offline", set);
    const down = () => setOnline(false);
    const up = () => setOnline(navigator.onLine);
    window.addEventListener("sf:network-down", down);
    window.addEventListener("sf:network-up", up);
    return () => {
      window.removeEventListener("online", set);
      window.removeEventListener("offline", set);
      window.removeEventListener("sf:network-down", down);
      window.removeEventListener("sf:network-up", up);
    };
  }, []);
  return online;
}
