"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { IconButton } from "./Button";

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  /** "bottom" slides up (phones); "right" slides in from the side (tablets and laptops). */
  side?: "bottom" | "right";
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/**
 * Slide-in panel on Radix Dialog (same focus/Escape/scroll-lock behavior as Modal).
 * Used for the mobile cart, sale details and filters.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  side = "bottom",
  footer,
  children,
  className,
}: SheetProps) {
  const bottom = "sf-sheet-bottom inset-x-0 bottom-0 max-h-[92dvh] rounded-t-xl shadow-sheet";
  const right = "sf-sheet-right inset-y-0 right-0 w-full max-w-md shadow-pop";
  const position = side === "bottom" ? bottom : right;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="sf-overlay fixed inset-0 z-50 bg-overlay" />
        <Dialog.Content
          className={cn(
            "fixed z-50 flex flex-col bg-surface text-foreground outline-none",
            position,
            className,
          )}
        >
          {side === "bottom" && (
            <div aria-hidden className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-border-strong md:hidden" />
          )}
          <header className="flex items-start justify-between gap-4 px-5 pb-3 pt-3">
            <div className="min-w-0">
              <Dialog.Title className="font-display text-xl font-bold leading-tight">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-1 text-sm text-muted-foreground">{description}</Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">{title}</Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <IconButton aria-label="Close" size="sm" className="-mr-2">
                <X />
              </IconButton>
            </Dialog.Close>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">{children}</div>
          {footer && (
            <footer className="border-t border-border bg-surface px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {footer}
            </footer>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
