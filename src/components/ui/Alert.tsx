import { AlertCircle, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Button } from "./Button";

const alertStyles = cva("flex items-start gap-3 rounded-lg border p-4 text-sm", {
  variants: {
    tone: {
      info: "border-primary/30 bg-primary-soft text-primary-soft-foreground",
      success: "border-success/30 bg-success-soft text-success-soft-foreground",
      warning: "border-warning/50 bg-warning-soft text-warning-soft-foreground",
      danger: "border-danger/30 bg-danger-soft text-danger-soft-foreground",
    },
  },
  defaultVariants: { tone: "info" },
});

const icons = { info: Info, success: CheckCircle2, warning: AlertTriangle, danger: AlertCircle };

interface AlertProps extends VariantProps<typeof alertStyles> {
  title?: string;
  children?: React.ReactNode;
  /** Shows a Retry button. */
  onRetry?: () => void;
  className?: string;
}

/** Inline message. Danger is announced to screen readers immediately (role="alert"). */
export function Alert({ tone = "info", title, children, onRetry, className }: AlertProps) {
  const Icon = icons[tone ?? "info"];
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cn(alertStyles({ tone }), className)}>
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && "mt-0.5")}>{children}</div>}
      </div>
      {onRetry && (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/** Nothing here yet. Says what to do next. */
export function EmptyState({
  icon,
  title,
  hint,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  hint?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-14 text-center", className)}>
      {icon && (
        <span aria-hidden className="mb-4 grid size-14 place-items-center rounded-full bg-surface-2 text-muted-foreground [&_svg]:size-7">
          {icon}
        </span>
      )}
      <p className="font-display text-lg font-bold">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-muted-foreground">{hint}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
