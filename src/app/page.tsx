import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/LandingPage";

export const metadata: Metadata = {
  title: { absolute: "StockFlow: inventory and point of sale for your shop" },
  description:
    "Scan or tap items into a sale, take payment, print the receipt and see the day's takings. Built for shops in Nigeria.",
};

export default function Home() {
  return <LandingPage />;
}
