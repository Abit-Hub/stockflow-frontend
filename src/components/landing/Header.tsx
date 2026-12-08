"use client";

import Link from "next/link";
import { Moon, Sun, Store } from "lucide-react";
import { Button, IconButton } from "@/components/ui";
import { useTheme } from "@/components/ThemeProvider";

export function Header() {
  const { resolved, setTheme } = useTheme();
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-8">
        <Link href="/" className="flex items-center gap-2 rounded-md font-display text-xl font-bold tracking-tight">
          <span aria-hidden className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Store className="size-5" />
          </span>
          StockFlow
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
          <a
            href="#how"
            className="hidden rounded-md px-3 py-2 text-sm font-semibold text-muted-foreground hover:text-foreground sm:block"
          >
            What it does
          </a>
          <IconButton
            aria-label={resolved === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            onClick={() => setTheme(resolved === "dark" ? "light" : "dark")}
          >
            {/* Both icons exist in the DOM; CSS picks one so there is no hydration flash */}
            <Sun className="hidden dark:block" />
            <Moon className="dark:hidden" />
          </IconButton>
          <Button asChild>
            <Link href="/login">Sign in</Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}
