"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { IconButton } from "./Button";

const sizes = {
  sm: "md:max-w-sm",
  md: "md:max-w-lg",
  lg: "md:max-w-2xl",
  xl: "md:max-w-4xl",
} as const;

interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  size?: keyof typeof sizes;
  /** Buttons row, pinned to the bottom while the body scrolls. */
  footer?: React.ReactNode;
  /** Hide the visible title but keep it for screen readers. */
  hideTitle?: boolean;
  /** Use role="alertdialog" for confirmations. */
  alert?: boolean;
  /** Small centered card even on phones (confirmations). Default: full screen on phones. */
  compact?: boolean;
  children: React.ReactNode;
  className?: string;
}

/**
 * Accessible dialog (Radix): focus trap, Escape to close, scroll lock, focus
 * returns to the trigger. Full screen on phones, centered card from `md` up.
 */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  size = "md",
  footer,
  hideTitle,
  alert,
  compact,
  children,
  className,
}: ModalProps) {
  const body = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);

  // Land on the first form field; for confirmations land on the first (safe) button.
  // Radix would otherwise focus the Close button in the header.
  const onOpenAutoFocus = (e: Event) => {
    const target =
      content.current?.querySelector<HTMLElement>("[data-autofocus]") ??
      body.current?.querySelector<HTMLElement>("input:not([type=hidden]), select, textarea") ??
      (alert ? foot.current?.querySelector<HTMLElement>("button") : null);
    if (target) {
      e.preventDefault();
      target.focus();
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="sf-overlay fixed inset-0 z-50 bg-overlay" />
        <Dialog.Content
          ref={content}
          role={alert ? "alertdialog" : "dialog"}
          onOpenAutoFocus={onOpenAutoFocus}
          className={cn(
            "sf-dialog fixed z-50 flex flex-col bg-surface text-foreground shadow-pop outline-none",
            compact
              ? "left-1/2 top-1/2 max-h-[90dvh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-xl"
              : "inset-0 md:inset-auto md:left-1/2 md:top-1/2 md:max-h-[90dvh] md:w-[calc(100%-2rem)] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-xl",
            compact ? sizes[size].replace("md:", "") : sizes[size],
            className,
          )}
        >
          <header className={cn("flex items-start justify-between gap-4 border-b border-border px-5 py-4", hideTitle && "sr-only")}>
            <div className="min-w-0">
              <Dialog.Title className="font-display text-xl font-bold leading-tight">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-1 text-sm text-muted-foreground">{description}</Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">{title}</Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <IconButton aria-label="Close" size="sm" className="-mr-2 -mt-1">
                <X />
              </IconButton>
            </Dialog.Close>
          </header>
          <div ref={body} className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
          {footer && (
            <footer ref={foot} className="flex flex-col-reverse gap-2 border-t border-border bg-surface px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end">
              {footer}
            </footer>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
