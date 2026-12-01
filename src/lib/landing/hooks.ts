import { useSyncExternalStore } from "react";

// Pin-and-scrub storytelling only on roomy screens for people who allow motion.
const PINNED_QUERY =
  "(min-width: 1024px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)";
const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

function useMedia(query: string, serverValue: boolean) {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}

export const usePinned = () => useMedia(PINNED_QUERY, false);
export const useReducedMotion = () => useMedia(REDUCED_QUERY, false);
