"use client";

import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";
import { formatNaira } from "@/lib/format";
import type { GroupBy } from "@/types";

const compact = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}m` : n >= 1_000 ? `${Math.round(n / 1_000)}k` : String(Math.round(n)));

const tick = (bucket: string, by: GroupBy) => (by === "month" ? format(parseISO(bucket), "MMM") : format(parseISO(bucket), by === "week" ? "d MMM" : "d"));

/** Bars of sales over time. Few bars are labelled with their amount; many just show the shape. */
export function BarSeries({ series, groupBy, compare }: { series: { bucket: string; sales: number }[]; groupBy: GroupBy; compare?: { sales: number }[] }) {
  const max = Math.max(...series.map((s) => s.sales), ...(compare ?? []).map((s) => s.sales), 1);
  const labelled = series.length <= 12;
  const summary = series.map((s) => `${tick(s.bucket, groupBy)} ${formatNaira(s.sales)}`).join(", ");
  return (
    <div role="img" aria-label={`Sales over time: ${summary}`}>
      <div className="flex h-44 items-end gap-1">
        {series.map((s, i) => {
          const before = compare?.[i];
          return (
            <div key={s.bucket} className="flex h-full min-w-0 flex-1 flex-col justify-end text-center">
              {labelled && <span className="mb-1 truncate text-xs tabular-nums text-muted-foreground">{s.sales > 0 ? compact(s.sales) : ""}</span>}
              <div className="flex h-full items-end gap-px">
                {before && <div style={{ height: `${Math.max((before.sales / max) * 100, before.sales > 0 ? 3 : 0)}%` }} className="w-full rounded-t-sm bg-muted-foreground/30" />}
                <div style={{ height: `${Math.max((s.sales / max) * 100, s.sales > 0 ? 3 : 1)}%` }} className={cn("w-full rounded-t-sm", s.sales > 0 ? "bg-primary" : "bg-border")} />
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex gap-1" aria-hidden>
        {series.map((s, i) => (
          <span key={s.bucket} className="min-w-0 flex-1 truncate text-center text-xs text-muted-foreground">
            {series.length <= 12 || i % Math.ceil(series.length / 8) === 0 ? tick(s.bucket, groupBy) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
