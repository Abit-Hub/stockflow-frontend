"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastKind = "success" | "error";
interface ToastAction { label: string; onClick: () => void }
interface ToastOptions { action?: ToastAction }
interface ToastItem { id: number; kind: ToastKind; message: string; action?: ToastAction }
interface ToastApi {
  success: (m: string, opts?: ToastOptions) => void;
  error: (m: string, opts?: ToastOptions) => void;
}

const ToastContext = createContext<ToastApi | null>(null);
let nextId = 1;

function Toast({ item, onDismiss }: { item: ToastItem; onDismiss: (id: number) => void }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const duration = item.kind === "error" ? 7000 : item.action ? 6000 : 3500;

  const start = useCallback(() => {
    timer.current = setTimeout(() => onDismiss(item.id), duration);
  }, [duration, item.id, onDismiss]);
  const stop = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  // Auto-dismiss, but pause while the pointer or keyboard focus is on the toast
  useEffect(() => {
    start();
    return stop;
  }, [start, stop]);

  const error = item.kind === "error";
  return (
    <div
      role={error ? "alert" : "status"}
      onMouseEnter={stop}
      onMouseLeave={start}
      onFocus={stop}
      onBlur={start}
      className={cn(
        "sf-toast pointer-events-auto flex items-start gap-3 rounded-lg border bg-surface px-4 py-3 text-foreground shadow-pop",
        error ? "border-danger/50" : "border-success/50",
      )}
    >
      {error ? (
        <AlertCircle aria-hidden className="mt-0.5 size-5 shrink-0 text-danger" />
      ) : (
        <CheckCircle2 aria-hidden className="mt-0.5 size-5 shrink-0 text-success" />
      )}
      <p className="flex-1 text-sm font-medium">{item.message}</p>
      {item.action && (
        <button
          type="button"
          onClick={() => {
            item.action?.onClick();
            onDismiss(item.id);
          }}
          className="-my-1 shrink-0 rounded-md px-3 py-2 text-sm font-bold text-primary hover:bg-primary-soft"
        >
          {item.action.label}
        </button>
      )}
      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        aria-label="Dismiss notification"
        className="-m-2 grid size-10 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-surface-2 hover:text-foreground"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const push = useCallback((kind: ToastKind, message: string, opts?: ToastOptions) => {
    // Keep the stack short: newest three
    setToasts((t) => [...t, { id: nextId++, kind, message, action: opts?.action }].slice(-3));
  }, []);

  const api = useMemo<ToastApi>(
    () => ({ success: (m, o) => push("success", m, o), error: (m, o) => push("error", m, o) }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {/* Sits above the phone checkout bar; bottom-right on larger screens */}
      <div className="pointer-events-none fixed inset-x-4 bottom-40 z-[100] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:right-4 sm:w-96 lg:bottom-4">
        {toasts.map((t) => (
          <Toast key={t.id} item={t} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
