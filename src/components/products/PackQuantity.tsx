"use client";

import { Input } from "@/components/ui";

interface Props {
  /** Total packs, as a string ("" when empty) */
  value: string;
  onChange: (totalPacks: string) => void;
  packsPerCarton?: number | null;
  min?: number;
  required?: boolean;
  autoFocus?: boolean;
}

/**
 * Quantity entry. Ordinary products get one box. Carton products get "cartons"
 * and "loose packs" boxes that add up to the packs the server stores, so the
 * manager can type what the paper book says.
 */
export function PackQuantity({ value, onChange, packsPerCarton, min = 0, required, autoFocus }: Props) {
  if (!packsPerCarton || packsPerCarton < 1) {
    return (
      <Input
        type="number"
        inputMode="numeric"
        min={min}
        step={1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        data-autofocus={autoFocus ? "" : undefined}
      />
    );
  }

  const total = value === "" ? null : Number(value);
  const cartons = total === null ? "" : String(Math.floor(total / packsPerCarton));
  const loose = total === null ? "" : String(total % packsPerCarton);
  const emit = (c: string, l: string) => {
    if (c === "" && l === "") return onChange("");
    onChange(String(Number(c || 0) * packsPerCarton + Number(l || 0)));
  };

  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block text-sm text-muted-foreground">Cartons</span>
          <Input type="number" inputMode="numeric" min={0} step={1} value={cartons} onChange={(e) => emit(e.target.value, loose)} required={required} data-autofocus={autoFocus ? "" : undefined} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-muted-foreground">Loose packs</span>
          <Input type="number" inputMode="numeric" min={0} step={1} value={loose} onChange={(e) => emit(cartons, e.target.value)} />
        </label>
      </div>
      <p className="mt-1 text-sm text-muted-foreground tabular-nums">
        {total === null ? `${packsPerCarton} packs in a carton` : `= ${total} packs (${packsPerCarton} in a carton)`}
      </p>
    </div>
  );
}
