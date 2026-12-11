import type { MetadataRoute } from "next";
import { absolute } from "./lib/site";

// Signed-in pages are kept out with a noindex tag on each page, not here:
// Google has to be able to fetch a page to see that tag.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/auth/", "/logout"] }],
    sitemap: absolute("/sitemap.xml"),
  };
}
