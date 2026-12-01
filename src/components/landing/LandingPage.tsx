"use client";

import dynamic from "next/dynamic";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { Hero } from "./Hero";

// The hero loads first; the story and everything below it load as a separate chunk.
const BelowFold = dynamic(() => import("./BelowFold"), {
  loading: () => <div aria-hidden className="min-h-screen" />,
});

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
        <BelowFold />
      </main>
      <Footer />
    </>
  );
}
