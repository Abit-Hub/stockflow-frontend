"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { buttonStyles, Card, IconButton } from "@/components/ui";

const KEY = "sf_get_started_dismissed";
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
const read = () => localStorage.getItem(KEY) === "1";

/** For a business that does not know its stock yet: the three things to do first. Dismissible. */
export function GetStarted() {
  const dismissed = useSyncExternalStore(subscribe, read, () => true);
  if (dismissed) return null;
  return (
    <Card className="space-y-3 border-primary/30 bg-primary-soft p-5 text-primary-soft-foreground">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-display text-lg font-bold">Getting started</h2>
        <IconButton aria-label="Hide this" onClick={() => { localStorage.setItem(KEY, "1"); listeners.forEach((l) => l()); }}>
          <X />
        </IconButton>
      </div>
      <ol className="list-decimal space-y-1 pl-5">
        <li>Count what is in the warehouse once and enter it on the Stock page. A rough count is fine.</li>
        <li>Record each day&apos;s production on the Production page, so stock stays right by itself.</li>
        <li>Record a take-out, enter what came back and settle up here. Past days can be recorded with the date on New take-out.</li>
      </ol>
      <div className="flex flex-wrap gap-2">
        <Link href="/dashboard/products" className={buttonStyles({ variant: "secondary" })}>Open Stock</Link>
        <Link href="/dashboard/production" className={buttonStyles({ variant: "secondary" })}>Open Production</Link>
      </div>
    </Card>
  );
}
