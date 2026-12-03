import { addDays, addMonths, addWeeks, addYears, differenceInCalendarDays, endOfMonth, endOfWeek, endOfYear, format, parseISO, startOfMonth, startOfWeek, startOfYear, subYears, subWeeks } from "date-fns";
import type { GroupBy } from "@/types";

export type PeriodMode = "day" | "week" | "month" | "year" | "custom";
export type CompareMode = "none" | "previous" | "lastYear" | "custom";

const iso = (d: Date) => format(d, "yyyy-MM-dd");
const MON = { weekStartsOn: 1 as const };

export interface Range {
  from: string;
  to: string;
}

/** The dates a period covers, from any date inside it. Weeks run Monday to Sunday. */
export function rangeFor(mode: PeriodMode, anchor: string, custom: Range): Range {
  const d = parseISO(anchor);
  switch (mode) {
    case "day": return { from: anchor, to: anchor };
    case "week": return { from: iso(startOfWeek(d, MON)), to: iso(endOfWeek(d, MON)) };
    case "month": return { from: iso(startOfMonth(d)), to: iso(endOfMonth(d)) };
    case "year": return { from: iso(startOfYear(d)), to: iso(endOfYear(d)) };
    default: return custom;
  }
}

/** Move the anchor one period back (-1) or forward (+1). */
export function step(mode: PeriodMode, anchor: string, dir: 1 | -1): string {
  const d = parseISO(anchor);
  const moved = mode === "week" ? addWeeks(d, dir) : mode === "month" ? addMonths(d, dir) : mode === "year" ? addYears(d, dir) : addDays(d, dir);
  return iso(moved);
}

/** Bars per bucket: days for up to two months, weeks up to a year, months beyond. */
export function groupFor(range: Range): GroupBy {
  const days = differenceInCalendarDays(parseISO(range.to), parseISO(range.from)) + 1;
  return days <= 62 ? "day" : days <= 366 ? "week" : "month";
}

/** Year view reads best by month. */
export const groupForMode = (mode: PeriodMode, range: Range): GroupBy => (mode === "year" ? "month" : groupFor(range));

/** The range to compare against. */
export function compareRange(mode: PeriodMode, range: Range, how: CompareMode, custom: Range): Range | null {
  if (how === "none") return null;
  if (how === "custom") return custom;
  const from = parseISO(range.from);
  const to = parseISO(range.to);
  if (how === "lastYear") {
    // a week lines up by weekday, so step back 52 weeks; everything else by calendar year
    return mode === "week" ? { from: iso(subWeeks(from, 52)), to: iso(subWeeks(to, 52)) } : { from: iso(subYears(from, 1)), to: iso(subYears(to, 1)) };
  }
  if (mode === "month") return rangeFor("month", iso(addMonths(from, -1)), custom);
  if (mode === "year") return rangeFor("year", iso(addYears(from, -1)), custom);
  const len = differenceInCalendarDays(to, from) + 1;
  return { from: iso(addDays(from, -len)), to: iso(addDays(from, -1)) };
}

/** Percent change from `before` to `now`. null when there is nothing to compare with. */
export const pctChange = (now: number, before: number): number | null => (before === 0 ? null : ((now - before) / Math.abs(before)) * 100);

export const labelFor = (mode: PeriodMode, range: Range): string => {
  const f = parseISO(range.from);
  const t = parseISO(range.to);
  if (mode === "day") return format(f, "EEE d MMM yyyy");
  if (mode === "month") return format(f, "MMMM yyyy");
  if (mode === "year") return format(f, "yyyy");
  return `${format(f, "d MMM")} – ${format(t, "d MMM yyyy")}`;
};
