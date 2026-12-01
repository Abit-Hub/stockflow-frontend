"use client";

import { forwardRef } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Spinner } from "./Spinner";

export const buttonStyles = cva(
  "inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-md font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-primary-hover",
        secondary: "border border-border-strong bg-surface text-foreground hover:bg-surface-2",
        soft: "bg-primary-soft text-primary-soft-foreground hover:brightness-95",
        danger: "bg-danger text-danger-foreground hover:bg-danger-hover",
        "danger-soft": "bg-danger-soft text-danger-soft-foreground hover:brightness-95",
        ghost: "text-foreground hover:bg-surface-2",
        link: "h-auto rounded-sm p-0 text-primary underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-9 px-3 text-sm [&_svg]:size-4",
        md: "h-11 px-4 text-base [&_svg]:size-5",
        lg: "h-14 px-6 text-lg [&_svg]:size-6",
      },
      block: { true: "w-full", false: "" },
    },
    defaultVariants: { variant: "primary", size: "md", block: false },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonStyles> {
  /** Shows a spinner and blocks clicks while work is in progress. */
  loading?: boolean;
  /** Render the child element (for example a Next <Link>) with button styles. */
  asChild?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, block, loading, asChild, disabled, children, type, ...props },
  ref,
) {
  const classes = cn(buttonStyles({ variant, size, block }), className);

  if (asChild) {
    return (
      <Slot ref={ref} className={classes} {...props}>
        {children}
      </Slot>
    );
  }

  return (
    <button
      ref={ref}
      type={type ?? "button"}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Spinner className="size-4 text-current" label="Working" />}
      {children}
    </button>
  );
});

const iconSizes = {
  sm: "size-9 [&_svg]:size-4",
  md: "size-11 [&_svg]:size-5",
  lg: "size-14 [&_svg]:size-6",
} as const;

export interface IconButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> {
  /** Required: icon-only controls need a name for screen readers and tooltips. */
  "aria-label": string;
  variant?: "ghost" | "soft" | "secondary" | "danger-soft";
  size?: keyof typeof iconSizes;
}

/** Icon-only button. 44px hit area by default so it is easy to tap on a counter tablet. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { className, variant = "ghost", size = "md", type, children, title, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type ?? "button"}
      title={title ?? props["aria-label"]}
      className={cn(
        buttonStyles({ variant, size: "md" }),
        "px-0",
        iconSizes[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
});
