export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="font-display text-2xl font-extrabold">No signal</h1>
      <p className="text-muted-foreground">
        This page has not been opened on this phone before, so it is not saved yet. Open StockFlow once with signal and the till, products and
        customers will work offline after that.
      </p>
      <a href="/dashboard" className="inline-flex min-h-11 items-center rounded-md bg-primary px-5 font-semibold text-primary-foreground">
        Try again
      </a>
    </main>
  );
}
