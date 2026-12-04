"use client";

import Link from "next/link";
import { CloudOff, RefreshCw, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useOnline, useOutbox, useSyncState } from "@/lib/offline/hooks";

/** Always-visible state of the connection and of work waiting to be sent. Taps through to the Sync page. */
export function SyncBadge({ className }: { className?: string }) {
  const online = useOnline();
  const state = useSyncState();
  const { waiting, attention } = useOutbox();

  let text: string | null = null;
  let tone = "bg-surface-2 text-muted-foreground";
  let Icon = CloudOff;
  if (attention.length > 0) {
    text = `${attention.length} need${attention.length === 1 ? "s" : ""} attention`;
    tone = "bg-danger-soft text-danger-soft-foreground";
    Icon = AlertTriangle;
  } else if (!online) {
    text = waiting.length > 0 ? `Offline, ${waiting.length} waiting` : "Offline";
    tone = "bg-warning-soft text-warning-soft-foreground";
  } else if (waiting.length > 0) {
    text = state === "signed-out" ? `${waiting.length} waiting. Sign in again` : `${waiting.length} waiting to send`;
    tone = "bg-warning-soft text-warning-soft-foreground";
    Icon = RefreshCw;
  }
  if (!text) return null;
  return (
    <Link
      href="/dashboard/sync"
      className={cn("inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold", tone, className)}
    >
      <Icon className={cn("size-4", state === "syncing" && waiting.length > 0 && "animate-spin")} aria-hidden />
      {text}
    </Link>
  );
}
