"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button, buttonStyles } from "@/components/ui";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h2 className="font-display text-xl font-bold">This page failed to load</h2>
      <p className="mt-2 text-muted-foreground">Your data is safe. Try again, or go back to the till.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button onClick={reset}>Try again</Button>
        <Link href="/dashboard/pos" className={buttonStyles({ variant: "secondary" })}>
          Go to point of sale
        </Link>
      </div>
    </div>
  );
}
