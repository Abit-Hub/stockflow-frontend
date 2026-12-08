import Link from "next/link";
import { Button } from "@/components/ui";

// Set NEXT_PUBLIC_CONTACT_URL (a WhatsApp link, mailto: or form). Hidden when unset.
const contactUrl = process.env.NEXT_PUBLIC_CONTACT_URL;

export function Hero() {
  return (
    <section className="mx-auto w-full max-w-4xl px-4 pb-14 pt-14 text-center sm:px-8 sm:pt-24">
      <h1 className="font-display text-[clamp(2.4rem,6vw,4.5rem)] font-extrabold leading-[1.02] tracking-[-0.035em]">
        Photograph the ledger.
        <span className="block text-primary">We do the sums.</span>
      </h1>
      <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground sm:text-xl">
        StockFlow reads the handwritten page, works out what was sold and what is owed, and lets you check it before anything is saved.
      </p>
      <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
        <Button asChild size="lg">
          <Link href="/login">Sign in</Link>
        </Button>
        {contactUrl && (
          <Button asChild size="lg" variant="secondary">
            <a href={contactUrl}>Talk to us</a>
          </Button>
        )}
      </div>
    </section>
  );
}
