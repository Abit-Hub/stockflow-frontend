import { Footer } from "./Footer";
import { Header } from "./Header";
import { Hero } from "./Hero";
import { Proofs } from "./Proofs";

export function LandingPage() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-5 focus:py-3 focus:font-bold focus:text-primary-foreground"
      >
        Skip to main content
      </a>
      <Header />
      <main id="main" tabIndex={-1} className="outline-none">
        <Hero />
        <Proofs />
        <p className="mx-auto max-w-2xl px-4 py-12 text-center text-muted-foreground sm:px-8">
          Run a shop with a till? StockFlow does that too: sell, take payment and print the receipt.
        </p>
      </main>
      <Footer />
    </>
  );
}
