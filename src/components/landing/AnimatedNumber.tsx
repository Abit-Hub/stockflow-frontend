"use client";

import { animate } from "motion";
import { useEffect, useRef } from "react";
import { formatNaira } from "@/lib/format";
import { ease, prefersReducedMotion } from "@/lib/landing/motion";

// Tweens between values and writes straight to the DOM, so it never re-renders.
export function AnimatedNaira({
  value,
  seconds = 0.9,
  className,
}: {
  value: number;
  seconds?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef(value);

  useEffect(() => {
    const controls = animate(from.current, value, {
      duration: prefersReducedMotion() ? 0 : seconds,
      ease: ease.out,
      onUpdate: (v) => {
        if (ref.current) ref.current.textContent = formatNaira(Math.round(v));
      },
    });
    from.current = value;
    return () => controls.stop();
  }, [value, seconds]);

  return (
    <span ref={ref} className={`tabular-nums ${className ?? ""}`}>
      {formatNaira(value)}
    </span>
  );
}
