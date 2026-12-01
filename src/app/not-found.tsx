"use client";
import Link from "next/link";
import { buttonStyles } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="text-center">
        <p className="font-display text-6xl font-extrabold text-primary/30">404</p>
        <h1 className="mt-2 font-display text-xl font-bold">We could not find that page</h1>
        <p className="mt-1 text-muted-foreground">The link may be old, or typed wrong.</p>
        <Link href="/dashboard" className={buttonStyles({ className: "mt-6" })}>
          Back to StockFlow
        </Link>
      </div>
    </div>
  );
}
