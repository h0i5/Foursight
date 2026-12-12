import type { MetadataRoute } from "next";
import { SITE_NAME, TAGLINE } from "./lib/site";

/**
 * Makes Foursight installable as an app (Android, desktop Chrome and Edge; iOS reads the
 * apple-* tags in layout.tsx). The dark colours match the default theme, so the splash
 * screen and the first frame look the same.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    // A fixed id keeps installs tied to this app if start_url ever changes.
    id: "/",
    name: `${SITE_NAME}: ${TAGLINE}`,
    short_name: SITE_NAME,
    description: "Practice trading NSE stocks with ₹2.5 lakh of virtual money.",
    start_url: "/?source=app",
    scope: "/",
    display: "standalone",
    background_color: "#0a0b0d",
    theme_color: "#0a0b0d",
    lang: "en-IN",
    dir: "ltr",
    categories: ["finance", "education"],
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Long-press the app icon for these.
    shortcuts: [
      { name: "Portfolio", url: "/portfolio", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Watchlist", url: "/watchlist", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Search stocks", short_name: "Search", url: "/search", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
