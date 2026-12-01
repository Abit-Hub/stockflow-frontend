"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { usePinned } from "@/lib/landing/hooks";
import { duration, ease, story } from "@/lib/landing/motion";
import { NumbersVisual, SellVisual, StockVisual, TeamVisual } from "./StoryVisuals";

gsap.registerPlugin(ScrollTrigger);

const steps = [
  {
    title: "Stock your shelf",
    body: "Add your products with prices and categories. See at a glance what is running low or gone, then restock or recount in a few taps.",
    Visual: StockVisual,
  },
  {
    title: "Sell in seconds",
    body: "Scan or tap items into the cart, take cash, transfer or card machine payment, show the change and print the receipt.",
    Visual: SellVisual,
  },
  {
    title: "Know your numbers",
    body: "Today's takings and profit, and how much came in by cash, transfer and card machine. No calculator, no counting slips.",
    Visual: NumbersVisual,
  },
  {
    title: "Trust your team",
    body: "Add staff and decide what they see. Cashiers sell without ever seeing what you paid for the stock.",
    Visual: TeamVisual,
  },
];

const heading = "A day at the counter, from opening the shelf to closing the till.";

function Heading() {
  return (
    <h2 className="max-w-4xl font-display text-[clamp(1.8rem,3.6vw,3rem)] font-extrabold leading-[1.05] tracking-[-0.03em]">
      {heading}
    </h2>
  );
}

export function Story() {
  const pinned = usePinned();
  return <section id="how" className="relative scroll-mt-16">{pinned ? <PinnedStory /> : <StackedStory />}</section>;
}

/* Desktop: the section pins, and scrolling walks through the four steps. */
function PinnedStory() {
  const root = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const trigger = useRef<ScrollTrigger | null>(null);
  const [active, setActive] = useState(0);

  useGSAP(
    () => {
      trigger.current = ScrollTrigger.create({
        trigger: root.current,
        start: "top top",
        end: `+=${steps.length * story.scrollPerStep}%`,
        pin: true,
        scrub: true,
        onUpdate: (self) => {
          gsap.set(fill.current, { scaleY: self.progress });
          setActive(Math.min(steps.length - 1, Math.floor(self.progress * steps.length)));
        },
      });
      document.fonts.ready.then(() => ScrollTrigger.refresh());
    },
    { scope: root },
  );

  const goTo = (i: number) => {
    const t = trigger.current;
    if (!t) return;
    window.scrollTo({ top: t.start + ((i + 0.5) / steps.length) * (t.end - t.start), behavior: "smooth" });
  };

  const { Visual } = steps[active];

  return (
    <div ref={root} className="flex h-screen min-h-[640px] flex-col justify-center bg-background">
      <div className="mx-auto w-full max-w-7xl px-8">
        <Heading />
        <div className="mt-10 grid grid-cols-[0.9fr_1fr] items-center gap-14">
          <div className="relative pl-8">
            <div aria-hidden className="absolute bottom-1 left-0 top-1 w-0.5 rounded-full bg-border-strong/50">
              <div ref={fill} className="size-full origin-top scale-y-0 rounded-full bg-primary" />
            </div>
            <ol>
              {steps.map((s, i) => (
                <li key={s.title} className="py-2.5">
                  <button
                    type="button"
                    onClick={() => goTo(i)}
                    aria-current={i === active ? "step" : undefined}
                    className="block w-full rounded-md text-left"
                  >
                    <span
                      className={`block font-display text-2xl font-bold tracking-tight transition-colors ${
                        i === active ? "text-foreground" : "text-muted-foreground/70"
                      }`}
                    >
                      {s.title}
                    </span>
                    <span
                      className={`grid transition-[grid-template-rows,opacity] duration-300 ${
                        i === active ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                      }`}
                    >
                      <span className="overflow-hidden">
                        <span className="mt-2 block max-w-md text-lg leading-relaxed text-muted-foreground">{s.body}</span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>

          <div className="grid min-h-[420px] place-items-center rounded-[28px] bg-surface-2 p-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={active}
                className="grid w-full place-items-center"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0, transition: { duration: duration.base, ease: ease.out } }}
                exit={{ opacity: 0, y: -10, transition: { duration: duration.fast } }}
              >
                <Visual />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

/* Phones, tablets and reduced motion: the same story as plain stacked blocks. */
function StackedStory() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-8 lg:py-24">
      <Heading />
      <div className="mt-12 space-y-16">
        {steps.map(({ title, body, Visual }) => (
          <motion.article
            key={title}
            className="grid items-center gap-6 md:grid-cols-2 md:gap-12"
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: duration.slow, ease: ease.out }}
          >
            <div>
              <h3 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{title}</h3>
              <p className="mt-2 max-w-md text-lg leading-relaxed text-muted-foreground">{body}</p>
            </div>
            <div className="grid place-items-center rounded-3xl bg-surface-2 p-4 sm:p-8">
              <Visual />
            </div>
          </motion.article>
        ))}
      </div>
    </div>
  );
}
