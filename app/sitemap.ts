import type { MetadataRoute } from "next";
import { symbols } from "./components/symbols";
import { absolute } from "./lib/site";
import { INDICES } from "./lib/indices";
import { LEADERBOARD } from "./lib/features";

// Public pages plus one page per stock. Signed-in pages are left out.
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pages: MetadataRoute.Sitemap = [
    { url: absolute("/"), lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: absolute("/stocks"), lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: absolute("/topmovers"), lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: absolute("/agents"), changeFrequency: "monthly", priority: 0.7 },
    ...(LEADERBOARD ? [{ url: absolute("/leaderboard"), lastModified: now, changeFrequency: "daily" as const, priority: 0.6 }] : []),
    { url: absolute("/signup"), changeFrequency: "yearly", priority: 0.5 },
    { url: absolute("/login"), changeFrequency: "yearly", priority: 0.3 },
    { url: absolute("/credits"), changeFrequency: "yearly", priority: 0.2 },
    { url: absolute("/terms"), changeFrequency: "yearly", priority: 0.2 },
    { url: absolute("/privacy"), changeFrequency: "yearly", priority: 0.2 },
  ];
  for (const i of INDICES) {
    pages.push({ url: absolute(`/indices/${i.slug}`), changeFrequency: "daily", priority: 0.7 });
  }
  const seen = new Set<string>();
  for (const s of symbols as { Scrip: string }[]) {
    if (seen.has(s.Scrip)) continue;
    seen.add(s.Scrip);
    pages.push({
      url: absolute(`/stocks/${encodeURIComponent(s.Scrip)}`),
      changeFrequency: "daily",
      priority: 0.6,
    });
  }
  return pages;
}
