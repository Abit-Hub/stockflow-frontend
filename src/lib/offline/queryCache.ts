import { createStore, del, get, set } from "idb-keyval";
import type { PersistedClient, Persister } from "@tanstack/react-query-persist-client";

/** The saved copy of what the app last showed (customers, debtors, dispatches...), kept on the device for offline reading. */
let _store: ReturnType<typeof createStore> | null = null;
const s = () => (_store ??= createStore("stockflow-query", "cache"));
const KEY = "client";

export const queryPersister: Persister = {
  persistClient: (client: PersistedClient) => set(KEY, client, s()),
  restoreClient: () => get<PersistedClient>(KEY, s()),
  removeClient: () => del(KEY, s()),
};

export const clearQueryCache = () => del(KEY, s());
