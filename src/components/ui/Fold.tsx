import { ChevronDown } from "lucide-react";

/** A section that stays shut until it is wanted. */
export function Fold({ title, hint, open, children }: { title: string; hint?: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group overflow-hidden rounded-lg border border-border bg-surface shadow-card">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
        <span>
          <span className="font-display text-lg font-bold">{title}</span>
          {hint && <span className="ml-2 text-sm text-muted-foreground">{hint}</span>}
        </span>
        <ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      {children}
    </details>
  );
}
