import type { MetadataRoute } from "next";
import { BRAND_COLOR, SITE_NAME, TAGLINE } from "./lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_NAME}: ${TAGLINE}`,
    short_name: SITE_NAME,
    description: "Practice trading NSE stocks with ₹2.5 lakh of virtual money.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: BRAND_COLOR,
    categories: ["finance", "education"],
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/logo.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
