"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./Button";
import { formatNumber } from "@/lib/format";

interface Props {
  page: number;
  limit: number;
  total: number;
  onPageChange: (page: number) => void;
  disabled?: boolean;
}

export default function Pagination({ page, limit, total, onPageChange, disabled }: Props) {
  if (total === 0) return null;

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3"
    >
      <p className="text-sm text-muted-foreground">
        Showing <span className="font-semibold text-foreground tabular-nums">{formatNumber(from)}</span> to{" "}
        <span className="font-semibold text-foreground tabular-nums">{formatNumber(to)}</span> of{" "}
        <span className="font-semibold text-foreground tabular-nums">{formatNumber(total)}</span>
      </p>
      <div className="flex items-center gap-2">
        <Button variant="secondary" disabled={disabled || page <= 1} onClick={() => onPageChange(page - 1)}>
          <ChevronLeft aria-hidden /> Previous
        </Button>
        <span className="text-sm text-muted-foreground tabular-nums" aria-current="page">
          {page} / {totalPages}
        </span>
        <Button variant="secondary" disabled={disabled || page >= totalPages} onClick={() => onPageChange(page + 1)}>
          Next <ChevronRight aria-hidden />
        </Button>
      </div>
    </nav>
  );
}
