"use client";

import Link from "next/link";
import { Laptop, Printer, ScanLine, Smartphone, Tablet } from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui";
import { duration, ease } from "@/lib/landing/motion";
import { Story } from "./Story";

const works = [
  { icon: Smartphone, label: "Phone" },
  { icon: Tablet, label: "Tablet" },
  { icon: Laptop, label: "Laptop" },
  { icon: ScanLine, label: "Barcode scanner" },
  { icon: Printer, label: "Receipt printer" },
];

const contactUrl = process.env.NEXT_PUBLIC_CONTACT_URL;

const fadeUp = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
  transition: { duration: duration.slow, ease: ease.out },
};

export default function BelowFold() {
  return (
    <>
      <Story />

      <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-8 lg:py-24">
        <motion.div {...fadeUp}>
          <h2 className="max-w-3xl font-display text-[clamp(1.8rem,3.6vw,3rem)] font-extrabold leading-[1.05] tracking-[-0.03em]">
            Works on the phone in your pocket and the laptop at the till.
          </h2>
          <ul className="mt-8 flex flex-wrap gap-3">
            {works.map(({ icon: Icon, label }) => (
              <li
                key={label}
                className="inline-flex items-center gap-2 rounded-full border border-border-strong bg-surface px-5 py-3 font-semibold"
              >
                <Icon aria-hidden className="size-5 text-primary" />
                {label}
              </li>
            ))}
          </ul>
        </motion.div>
      </section>

      <section className="px-4 pb-20 sm:px-8 lg:pb-28">
        <motion.div
          {...fadeUp}
          className="mx-auto max-w-7xl rounded-[28px] bg-primary px-6 py-14 text-center text-primary-foreground sm:px-12 lg:py-20"
        >
          <h2 className="mx-auto max-w-3xl font-display text-[clamp(1.9rem,4vw,3.4rem)] font-extrabold leading-[1.05] tracking-[-0.03em]">
            Close the till knowing exactly where you stand.
          </h2>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg" className="bg-primary-foreground text-primary hover:bg-primary-foreground/90">
              <Link href="/login">Sign in to your shop</Link>
            </Button>
            {contactUrl && (
              <Button
                asChild
                size="lg"
                variant="ghost"
                className="text-primary-foreground hover:bg-primary-foreground/15"
              >
                <a href={contactUrl}>Talk to us</a>
              </Button>
            )}
          </div>
        </motion.div>
      </section>
    </>
  );
}
