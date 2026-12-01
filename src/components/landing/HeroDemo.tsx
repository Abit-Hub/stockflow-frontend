"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { ScanLine } from "lucide-react";
import { formatNaira } from "@/lib/format";
import { demo, ease, reveal } from "@/lib/landing/motion";
import { useReducedMotion } from "@/lib/landing/hooks";
import { AnimatedNaira } from "./AnimatedNumber";

const items = [
  { name: "Indomie Chicken, carton", qty: 1, price: 7200 },
  { name: "Peak Milk 400g", qty: 2, price: 3450 },
  { name: "Phone charger Type-C", qty: 1, price: 2500 },
];
const lineTotal = (i: number) => items[i].qty * items[i].price;
const CASH = 20000;
const TOTAL = items.reduce((s, _, i) => s + lineTotal(i), 0);

// 0 = empty, 1..3 = items scanned, 4 = cash received, 5 = change shown, 6 = paid
const LAST = 6;

/** A looping sample sale: scan, total, cash, change, paid. Static when motion is reduced. */
export function HeroDemo() {
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (reduced) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const run = () => {
      setStep(0);
      demo.scan.forEach((t, i) => timers.push(setTimeout(() => setStep(i + 1), t)));
      timers.push(setTimeout(() => setStep(4), demo.cash));
      timers.push(setTimeout(() => setStep(5), demo.change));
      timers.push(setTimeout(() => setStep(6), demo.paid));
      timers.push(setTimeout(run, demo.paid + demo.hold));
    };
    run();
    return () => timers.forEach(clearTimeout);
  }, [reduced]);

  const shown = reduced ? LAST : step;
  const scanned = Math.min(shown, 3);
  const total = items.slice(0, scanned).reduce((s, _, i) => s + lineTotal(i), 0);
  const latest = scanned > 0 ? items[scanned - 1] : null;

  return (
    <div className="relative mx-auto w-full max-w-md" aria-label="Sample sale animation" role="img">
      {/* Scan chip */}
      <div className="mb-3 flex h-11 items-center">
        <AnimatePresence mode="wait">
          {latest && shown <= 3 && (
            <motion.div
              key={latest.name}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.25, ease: ease.out } }}
              exit={{ opacity: 0, y: -8, transition: { duration: 0.15 } }}
              className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-4 py-2 text-sm font-semibold text-primary-soft-foreground"
            >
              <ScanLine aria-hidden className="size-4" /> Scanned {latest.name}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Receipt paper: always white, like the real thing */}
      <div
        className="relative rounded-t-lg bg-white px-6 pb-10 pt-6 text-[#14172b] shadow-pop"
        style={{
          WebkitMaskImage: "radial-gradient(circle at 8px 100%, transparent 6px, #000 6.5px)",
          WebkitMaskSize: "16px 100%",
          WebkitMaskPosition: "bottom",
          maskImage: "radial-gradient(circle at 8px 100%, transparent 6px, #000 6.5px)",
          maskSize: "16px 100%",
          maskPosition: "bottom",
        }}
      >
        <p className="text-center font-display text-lg font-extrabold tracking-tight">Mama Tolu Stores</p>
        <p className="mb-4 text-center text-xs text-[#565c78]">Sample sale</p>
        <ul className="min-h-[7.5rem] space-y-2 border-y border-dashed border-[#b9bed2] py-3 text-sm">
          <AnimatePresence initial={false}>
            {items.slice(0, scanned).map((it, i) => (
              <motion.li
                key={it.name}
                initial={reveal.off}
                animate={reveal.on(0)}
                className="flex items-baseline justify-between gap-3"
              >
                <span>
                  {it.name}
                  <span className="block text-xs text-[#565c78]">
                    {it.qty} &times; {formatNaira(it.price)}
                  </span>
                </span>
                <span className="font-semibold tabular-nums">{formatNaira(lineTotal(i))}</span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>

        <div className="mt-3 flex items-baseline justify-between">
          <span className="text-sm font-semibold">Total</span>
          <AnimatedNaira value={total} seconds={demo.count} className="font-display text-3xl font-extrabold" />
        </div>

        <div className="mt-2 min-h-[3.25rem] space-y-1 text-sm">
          {shown >= 4 && (
            <motion.p initial={reveal.off} animate={reveal.on(0)} className="flex justify-between">
              <span>Cash received</span>
              <span className="font-semibold tabular-nums">{formatNaira(CASH)}</span>
            </motion.p>
          )}
          {shown >= 5 && (
            <motion.p initial={reveal.off} animate={reveal.on(0)} className="flex justify-between font-bold text-[#16603b]">
              <span>Change</span>
              <span className="tabular-nums">{formatNaira(CASH - TOTAL)}</span>
            </motion.p>
          )}
        </div>

        <div className="mt-1 flex min-h-12 justify-end">
          {shown >= 6 && (
            <motion.span
              initial={{ opacity: 0, scale: 1.6, rotate: -14 }}
              animate={{ opacity: 1, scale: 1, rotate: -6, transition: { duration: 0.3, ease: ease.out } }}
              className="self-center rounded-md border-2 border-[#1f7a4d] px-3 py-1 font-display text-lg font-extrabold uppercase tracking-wide text-[#1f7a4d]"
            >
              Paid
            </motion.span>
          )}
        </div>
      </div>
    </div>
  );
}
