import { cn } from "@/lib/utils";
import { NAIRA } from "@/lib/format";

/**
 * Stand-in for lucide's DollarSign, which has no naira glyph. Sizes with the same
 * classes as an icon (size-5) and inherits the current text colour.
 */
export function NairaIcon({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-grid size-5 place-items-center font-display text-[1.15em] font-bold leading-none", className)}
    >
      {NAIRA}
    </span>
  );
}
