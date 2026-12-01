"use client";

import { motion } from "motion/react";
import { Check, EyeOff, Eye } from "lucide-react";
import { Badge } from "@/components/ui";
import { formatNaira } from "@/lib/format";
import { reveal } from "@/lib/landing/motion";
import { AnimatedNaira } from "./AnimatedNumber";

const Panel = ({ children }: { children: React.ReactNode }) => (
  <div className="w-full max-w-md space-y-3 rounded-xl border border-border bg-surface p-5 shadow-card">{children}</div>
);

const row = (i: number) => ({ initial: reveal.off, animate: reveal.on(i * 0.08) });

/* 1. Stock: see what is low or out, restock */
export function StockVisual() {
  const rows = [
    { name: "Indomie Chicken, carton", left: 48, tone: "success" as const, label: "48 in stock" },
    { name: "Peak Milk 400g", left: 3, tone: "warning" as const, label: "3 left" },
    { name: "Phone charger Type-C", left: 0, tone: "danger" as const, label: "Out of stock" },
    { name: "Bournvita 900g", left: 21, tone: "success" as const, label: "21 in stock" },
  ];
  return (
    <Panel>
      <p className="font-display text-lg font-bold">Products</p>
      {rows.map((r, i) => (
        <motion.div key={r.name} {...row(i)} className="flex items-center justify-between gap-3 border-t border-border pt-3 text-sm">
          <span className="font-semibold">{r.name}</span>
          <Badge tone={r.tone}>{r.label}</Badge>
        </motion.div>
      ))}
    </Panel>
  );
}

/* 2. Sell: a cart with the charge bar */
export function SellVisual() {
  return (
    <Panel>
      <p className="font-display text-lg font-bold">Cart</p>
      {[
        ["Peak Milk 400g", "2 × ₦3,450", 6900],
        ["Phone charger Type-C", "1 × ₦2,500", 2500],
      ].map(([n, q, t], i) => (
        <motion.div key={n as string} {...row(i)} className="flex items-center justify-between gap-3 border-t border-border pt-3 text-sm">
          <span>
            <span className="font-semibold">{n}</span>
            <span className="block text-muted-foreground">{q}</span>
          </span>
          <span className="font-semibold tabular-nums">{formatNaira(t as number)}</span>
        </motion.div>
      ))}
      <motion.div
        {...row(2)}
        className="flex items-center justify-between rounded-lg bg-primary px-4 py-4 text-primary-foreground"
      >
        <span className="font-semibold">Charge</span>
        <span className="font-display text-2xl font-extrabold tabular-nums">{formatNaira(9400)}</span>
      </motion.div>
      <div className="flex gap-2 text-xs font-semibold text-muted-foreground">
        <span className="rounded-full bg-surface-2 px-3 py-1">Cash</span>
        <span className="rounded-full bg-surface-2 px-3 py-1">Bank transfer</span>
        <span className="rounded-full bg-surface-2 px-3 py-1">Card machine</span>
      </div>
    </Panel>
  );
}

/* 3. Numbers: takings and the split by payment method */
export function NumbersVisual() {
  const split = [
    ["Cash", 96000, 52],
    ["Bank transfer", 62250, 34],
    ["Card machine", 26000, 14],
  ] as const;
  return (
    <Panel>
      <p className="text-sm font-medium text-muted-foreground">Today&rsquo;s takings</p>
      <AnimatedNaira value={184250} className="block font-display text-4xl font-extrabold" />
      <div className="space-y-3 pt-2">
        {split.map(([name, amt, pct], i) => (
          <motion.div key={name} {...row(i)}>
            <div className="mb-1 flex justify-between text-sm">
              <span className="font-semibold">{name}</span>
              <span className="tabular-nums text-muted-foreground">{formatNaira(amt)}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-surface-2">
              <motion.div
                className="h-full rounded-full bg-primary"
                initial={{ width: 0 }}
                animate={{ width: `${pct}%`, transition: { duration: 0.8, delay: 0.2 + i * 0.1 } }}
              />
            </div>
          </motion.div>
        ))}
      </div>
    </Panel>
  );
}

/* 4. Team: who sees what */
export function TeamVisual() {
  const people = [
    { role: "Owner", sees: true, note: "Everything, plus staff and settings" },
    { role: "Manager", sees: true, note: "Sells, manages stock, sees costs" },
    { role: "Cashier", sees: false, note: "Sells and checks prices and stock" },
  ];
  return (
    <Panel>
      <p className="font-display text-lg font-bold">Your team</p>
      {people.map((p, i) => (
        <motion.div key={p.role} {...row(i)} className="flex items-start justify-between gap-3 border-t border-border pt-3 text-sm">
          <span>
            <span className="font-semibold">{p.role}</span>
            <span className="block text-muted-foreground">{p.note}</span>
          </span>
          <Badge tone={p.sees ? "success" : "neutral"} icon={p.sees ? <Eye /> : <EyeOff />}>
            {p.sees ? "Sees cost price" : "Cost price hidden"}
          </Badge>
        </motion.div>
      ))}
      <p className="flex items-center gap-2 pt-1 text-sm text-muted-foreground">
        <Check aria-hidden className="size-4 text-success" /> Deactivated staff are signed out straight away.
      </p>
    </Panel>
  );
}
