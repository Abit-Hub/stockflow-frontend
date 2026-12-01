"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { Button } from "@/components/ui";
import { duration, ease, heroIntro } from "@/lib/landing/motion";
import { HeroDemo } from "./HeroDemo";

const lines = ["Every sale recorded.", "Every item counted.", "Every naira tracked."];

// Set NEXT_PUBLIC_CONTACT_URL (a WhatsApp link, mailto: or form). Hidden when unset.
const contactUrl = process.env.NEXT_PUBLIC_CONTACT_URL;

export function Hero() {
  return (
    <section className="mx-auto grid w-full max-w-7xl items-center gap-12 px-4 pb-20 pt-10 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:gap-10 lg:pb-28 lg:pt-16">
      <div>
        <h1 className="font-display text-[clamp(2.2rem,4.6vw,4rem)] font-extrabold leading-[1.02] tracking-[-0.035em]">
          {lines.map((line, i) => (
            <span key={line} className="block overflow-hidden pb-[0.08em]">
              <motion.span
                className="block"
                initial={{ y: "110%" }}
                animate={{ y: 0 }}
                transition={{
                  duration: heroIntro.lineDuration,
                  ease: ease.out,
                  delay: heroIntro.delay + i * heroIntro.lineStagger,
                }}
              >
                {line}
              </motion.span>
            </span>
          ))}
        </h1>

        <motion.p
          className="mt-6 max-w-[34rem] text-lg leading-relaxed text-muted-foreground sm:text-xl"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: duration.slow, ease: ease.out, delay: 0.55 }}
        >
          StockFlow runs your shop counter. Scan or tap items into a sale, take payment, print the receipt, and see
          the day&rsquo;s takings without a calculator.
        </motion.p>

        <motion.div
          className="mt-9 flex flex-wrap items-center gap-3"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: duration.slow, ease: ease.out, delay: 0.7 }}
        >
          <Button asChild size="lg">
            <Link href="/login">Sign in to your shop</Link>
          </Button>
          {contactUrl && (
            <Button asChild size="lg" variant="secondary">
              <a href={contactUrl}>Talk to us</a>
            </Button>
          )}
        </motion.div>
      </div>

      <HeroDemo />
    </section>
  );
}
