import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/LandingPage";

export const metadata: Metadata = {
  title: { absolute: "StockFlow: photograph the ledger, we do the sums" },
  description:
    "Photograph your handwritten sales page. StockFlow reads it, works out what was sold and what is owed, and you check it before anything is saved. Built for distributors in Nigeria.",
};

export default function Home() {
  return <LandingPage />;
}
