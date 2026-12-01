import { cn } from "@/lib/utils";
import { Skeleton } from "./Spinner";

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  align?: "left" | "right" | "center";
  /** Extra classes for the header and body cells (widths, whitespace). */
  className?: string;
  /** Hide this column in the table (cards still show whatever `card` renders). */
  hidden?: boolean;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /**
   * How a row looks below `lg`. Tables with 6+ columns do not fit a phone or a
   * tablet next to the sidebar, so rows become tappable cards instead.
   */
  card: (row: T) => React.ReactNode;
  onRowClick?: (row: T) => void;
  /** Dims the table while a refetch is in flight, keeping the old rows visible. */
  fetching?: boolean;
  /** First load: shows skeleton rows. */
  loading?: boolean;
  empty?: React.ReactNode;
  caption: string;
  className?: string;
}

const align = { left: "text-left", right: "text-right", center: "text-center" } as const;

/**
 * Table from `lg` up, card list below. The caption names the table for screen
 * readers; headers carry scope="col". Row click is optional and keyboard-reachable.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  card,
  onRowClick,
  fetching,
  loading,
  empty,
  caption,
  className,
}: DataTableProps<T>) {
  const visible = columns.filter((c) => !c.hidden);

  if (loading) {
    return (
      <div className={className} aria-busy>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="border-b border-border p-4 last:border-0">
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="mt-2 h-4 w-2/3" />
          </div>
        ))}
      </div>
    );
  }

  if (rows.length === 0) return <>{empty}</>;

  return (
    <div className={cn("transition-opacity", fetching && "opacity-60", className)}>
      {/* Phones and tablets */}
      <ul className="divide-y divide-border lg:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)}>
            {onRowClick ? (
              <button
                type="button"
                onClick={() => onRowClick(row)}
                className="block w-full p-4 text-left hover:bg-surface-2 focus-visible:bg-surface-2"
              >
                {card(row)}
              </button>
            ) : (
              <div className="p-4">{card(row)}</div>
            )}
          </li>
        ))}
      </ul>

      {/* Laptops and desktops */}
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-border bg-surface-2/60">
              {visible.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={cn("px-4 py-3 text-xs font-semibold text-muted-foreground", align[c.align ?? "left"], c.className)}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          onRowClick(row);
                        }
                      }
                    : undefined
                }
                tabIndex={onRowClick ? 0 : undefined}
                className={cn(onRowClick && "cursor-pointer hover:bg-surface-2/70 focus-visible:bg-surface-2")}
              >
                {visible.map((c) => (
                  <td key={c.key} className={cn("px-4 py-3 align-middle", align[c.align ?? "left"], c.className)}>
                    {c.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
