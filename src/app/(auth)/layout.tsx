import Link from "next/link";
import { Store } from "lucide-react";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-10">
      <Link href="/" className="mb-8 flex items-center gap-2.5 rounded-md">
        <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground">
          <Store className="size-6" />
        </span>
        <span className="font-display text-2xl font-bold tracking-tight">StockFlow</span>
      </Link>
      <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-card sm:p-8">{children}</div>
    </div>
  );
}
