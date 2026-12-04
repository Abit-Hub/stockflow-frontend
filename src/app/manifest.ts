import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "StockFlow",
    short_name: "StockFlow",
    description: "Sales, stock and dispatch for your business, working even with poor signal.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#f4f5f8",
    theme_color: "#2b3a8f",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
