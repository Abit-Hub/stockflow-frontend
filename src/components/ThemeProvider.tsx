"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type ThemeChoice = "light" | "dark" | "system";
const KEY = "stockflow-theme";

/**
 * Until every screen is on the new tokens (see the redesign phases), the default
 * stays "light" so unmigrated pages never render half-dark. Flip this to "system"
 * once the dashboard shell ships the toggle.
 */
export const DEFAULT_THEME: ThemeChoice = "light";

/** Inline script run in <head>: sets the .dark class before paint. */
export const THEME_INIT_SCRIPT = `(function(){try{var c=localStorage.getItem("${KEY}")||"${DEFAULT_THEME}";var d=c==="dark"||(c==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}})();`;

interface ThemeApi {
  theme: ThemeChoice;
  resolved: "light" | "dark";
  setTheme: (t: ThemeChoice) => void;
}

const ThemeContext = createContext<ThemeApi | null>(null);

const darkQuery = "(prefers-color-scheme: dark)";

function readSaved(): ThemeChoice {
  if (typeof window === "undefined") return DEFAULT_THEME;
  const v = localStorage.getItem(KEY);
  return v === "light" || v === "dark" || v === "system" ? v : DEFAULT_THEME;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Nothing here renders theme-dependent markup on the server, so reading
  // localStorage in the initializer cannot cause a hydration mismatch.
  const [theme, setThemeState] = useState<ThemeChoice>(readSaved);
  const [systemDark, setSystemDark] = useState(
    () => typeof window !== "undefined" && window.matchMedia(darkQuery).matches,
  );

  const resolved: "light" | "dark" = theme === "system" ? (systemDark ? "dark" : "light") : theme;

  // Keep the <html> class in step (the init script already painted the first frame)
  useEffect(() => {
    document.documentElement.classList.toggle("dark", resolved === "dark");
  }, [resolved]);

  // Follow the OS setting
  useEffect(() => {
    const mq = window.matchMedia(darkQuery);
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const setTheme = useCallback((t: ThemeChoice) => {
    localStorage.setItem(KEY, t);
    setThemeState(t);
  }, []);

  return <ThemeContext.Provider value={{ theme, resolved, setTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
