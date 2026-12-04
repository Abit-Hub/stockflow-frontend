import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { RegisterSW } from "@/components/offline/RegisterSW";
import Providers from "@/components/Providers";
import { THEME_INIT_SCRIPT } from "@/components/ThemeProvider";

// Both families include the naira sign (U+20A6), which lives in the
// latin-ext subset. Check this before swapping either font.
const display = Bricolage_Grotesque({
  variable: "--nf-display",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});
const body = Plus_Jakarta_Sans({
  variable: "--nf-body",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "StockFlow", template: "%s | StockFlow" },
  description: "Inventory, point of sale and sales reporting for your shop.",
  appleWebApp: { capable: true, title: "StockFlow", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f5f8" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1224" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        {/* Applies the saved theme before first paint so there is no flash */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="font-sans antialiased">
        <Providers>{children}</Providers>
        <RegisterSW />
      </body>
    </html>
  );
}
