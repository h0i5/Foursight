/**
 * One place for how Foursight names and describes itself to search engines and
 * link previews. Keep the name spelled "Foursight" everywhere (never "FourSight",
 * "Four Sight" or "Foresight"), so Google learns one brand.
 */

/** Production address. Set NEXT_PUBLIC_SITE_URL to change it (no trailing slash). */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://foursight.harshiyer.in").replace(/\/+$/, "");

/** Where company logos live (Cloudflare R2). Set NEXT_PUBLIC_ASSETS_URL to change it. */
export const ASSETS_URL = (process.env.NEXT_PUBLIC_ASSETS_URL ?? "https://assets.foursight.harshiyer.in").replace(/\/+$/, "");

/** A stock's logo. A symbol with no logo answers 404. */
export function logoUrl(symbol: string): string {
  return `${ASSETS_URL}/logos/${encodeURIComponent(symbol)}`;
}

export const SITE_NAME = "Foursight";

/** Names Google may fall back to if it won't show the main one. Most preferred first. */
export const ALT_NAMES = ["Foursight Paper Trading", "Foursight India"];

/** Short line that goes after the name in titles and cards. */
export const TAGLINE = "Paper trading for Indian stocks";

export const DESCRIPTION =
  "Practice trading NSE stocks with ₹2.5 lakh of virtual money and live prices. Free, open-source paper trading for India: no card, no real money.";

export const BRAND_COLOR = "#037a68";

export const GITHUB_URL = "https://github.com/h0i5/foursight";
export const AUTHOR_URL = "https://harshiyer.in";

/** Absolute URL for a path on the site. */
export function absolute(path = "/"): string {
  return SITE_URL + (path.startsWith("/") ? path : `/${path}`);
}

/** The mark as an SVG data URL, for images drawn on the server (OG cards). */
export const LOGO_SVG_DATA_URL =
  "data:image/svg+xml;base64," +
  btoa(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="${BRAND_COLOR}"/><polyline points="20,70 40,50 54,66 80,38" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><g fill="#fff"><circle cx="50" cy="40" r="4.6"/><circle cx="59.5" cy="40" r="4.6"/><rect x="50" y="35.6" width="9.5" height="5"/><rect x="47.8" y="31.4" width="4.4" height="4.4"/><rect x="57.3" y="31.4" width="4.4" height="4.4"/></g><g fill="${BRAND_COLOR}"><circle cx="50" cy="40.6" r="2"/><circle cx="59.5" cy="40.6" r="2"/></g></svg>`,
  );
