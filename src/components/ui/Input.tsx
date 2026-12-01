"use client";

import { cloneElement, forwardRef, isValidElement, useId, useState } from "react";
import { Eye, EyeOff, Minus, Plus, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAIRA } from "@/lib/format";

/* ---------- shared control look ---------- */

// 16px text keeps iOS from zooming the page when a field is focused.
export const controlStyles =
  "block w-full rounded-md border border-border-strong bg-surface px-3 text-base text-foreground placeholder:text-muted-foreground/80 transition-colors hover:border-primary/60 focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-surface-2 disabled:opacity-60 aria-[invalid=true]:border-danger aria-[invalid=true]:focus-visible:outline-danger";

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, type = "text", ...props }, ref) {
    return <input ref={ref} type={type} className={cn(controlStyles, "h-11", className)} {...props} />;
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, rows = 3, ...props }, ref) {
    return <textarea ref={ref} rows={rows} className={cn(controlStyles, "py-2.5", className)} {...props} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...props }, ref) {
    return (
      <select ref={ref} className={cn(controlStyles, "h-11 cursor-pointer pr-8", className)} {...props}>
        {children}
      </select>
    );
  },
);

/* ---------- Field: label + hint + error, wired to the control ---------- */

interface FieldProps {
  label: string;
  /** Visually hide the label (it still names the control for screen readers). */
  hideLabel?: boolean;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
  /** A single control: Input, Select, Textarea, MoneyInput... */
  children: React.ReactElement<Record<string, unknown>>;
}

/**
 * Associates the label, hint and error with the control (htmlFor, aria-invalid,
 * aria-describedby) so clicking the label focuses it and screen readers announce it.
 */
export function Field({ label, hideLabel, hint, error, required, className, children }: FieldProps) {
  const uid = useId();
  const id = (children.props.id as string | undefined) ?? `f${uid}`;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;

  const control = isValidElement(children)
    ? cloneElement(children, {
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": describedBy,
        required: required ?? children.props.required,
      })
    : children;

  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className={cn("block text-sm font-semibold text-foreground", hideLabel && "sr-only")}>
        {label}
        {required && <span className="ml-0.5 text-danger" aria-hidden>*</span>}
      </label>
      {control}
      {hint && !error && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-sm font-medium text-danger-soft-foreground">
          {error}
        </p>
      )}
    </div>
  );
}

/* ---------- Password ---------- */

/** Password field with a show/hide button, so mistyped passwords on a phone can be checked. */
export const PasswordInput = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function PasswordInput({ className, ...props }, ref) {
    const [shown, setShown] = useState(false);
    return (
      <div className="relative">
        <input
          ref={ref}
          type={shown ? "text" : "password"}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={cn(controlStyles, "h-11 pr-12", className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShown((v) => !v)}
          aria-label={shown ? "Hide password" : "Show password"}
          aria-pressed={shown}
          className="absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-surface-2 hover:text-foreground"
        >
          {shown ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      </div>
    );
  },
);

/* ---------- Money ---------- */

/** Text input with a naira prefix and a decimal keypad on phones. Value stays a string. */
export const MoneyInput = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function MoneyInput({ className, ...props }, ref) {
    return (
      <div className="relative">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center font-display font-bold text-muted-foreground"
        >
          {NAIRA}
        </span>
        <input
          ref={ref}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          className={cn(controlStyles, "h-11 pl-8 tabular-nums", className)}
          {...props}
        />
      </div>
    );
  },
);

/* ---------- Search ---------- */

interface SearchInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "onChange"> {
  value: string;
  onChange: (value: string) => void;
  /** Required: the field has no visible label. */
  "aria-label": string;
}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(function SearchInput(
  { value, onChange, className, ...props },
  ref,
) {
  return (
    <div className={cn("relative", className)}>
      <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
      <input
        ref={ref}
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(controlStyles, "h-11 pl-10 pr-10 [&::-webkit-search-cancel-button]:hidden")}
        {...props}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange("")}
          className="absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-surface-2 hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
});

/* ---------- Quantity ---------- */

interface QuantityStepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  /** Name for screen readers, e.g. "Quantity of Indomie noodles". */
  label: string;
  className?: string;
}

/**
 * +/- buttons with 44px targets and a typeable number. Emptying the box while
 * typing does NOT change the quantity: the value is only committed on blur/Enter,
 * and is clamped to min/max. It never removes a line; do that with an explicit button.
 */
export function QuantityStepper({ value, onChange, min = 1, max, label, className }: QuantityStepperProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min, Math.floor(n)));
  const commit = () => {
    if (draft !== null) {
      const n = parseInt(draft, 10);
      if (Number.isFinite(n)) onChange(clamp(n));
      setDraft(null);
    }
  };

  return (
    <div className={cn("inline-flex items-center rounded-md border border-border-strong bg-surface", className)}>
      <button
        type="button"
        aria-label={`Decrease ${label}`}
        disabled={value <= min}
        onClick={() => onChange(clamp(value - 1))}
        className="grid size-11 place-items-center rounded-l-md text-foreground hover:bg-surface-2 disabled:opacity-40"
      >
        <Minus className="size-5" />
      </button>
      <input
        aria-label={label}
        inputMode="numeric"
        pattern="[0-9]*"
        value={draft ?? String(value)}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && commit()}
        className="h-11 w-12 bg-transparent text-center text-base font-semibold tabular-nums text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      />
      <button
        type="button"
        aria-label={`Increase ${label}`}
        disabled={max !== undefined && value >= max}
        onClick={() => onChange(clamp(value + 1))}
        className="grid size-11 place-items-center rounded-r-md text-foreground hover:bg-surface-2 disabled:opacity-40"
      >
        <Plus className="size-5" />
      </button>
    </div>
  );
}
