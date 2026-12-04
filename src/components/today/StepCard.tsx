import { CheckCircle2 } from "lucide-react";
import { Card } from "@/components/ui";
import { cn } from "@/lib/utils";

/** One step of the day: a number, what it is, how it stands, and one main action. */
export function StepCard({ n, title, status, done, action, children, className }: {
  n: number;
  title: string;
  status?: string;
  done?: boolean;
  action?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("space-y-3 p-5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden
            className={cn("grid size-9 shrink-0 place-items-center rounded-full font-display font-bold", done ? "bg-success-soft text-success-soft-foreground" : "bg-primary-soft text-primary-soft-foreground")}
          >
            {done ? <CheckCircle2 className="size-5" /> : n}
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold leading-tight">{title}</h2>
            {status && <p className="text-muted-foreground">{status}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}
