/**
 * Colours for the link-preview cards, copied from the site's tokens in globals.css.
 * next/og can't read CSS variables, so they live here as plain hex.
 */
export type OgTheme = {
  bg: string;
  fg: string;
  muted: string;
  border: string;
  brand: string;
  brandFg: string;
  pos: string;
  neg: string;
  /** Night cards share the landing page's deep teal sky in either colour mode. */
  night: boolean;
};

/** Quote cards: the site's dark mode. */
export const DARK: OgTheme = {
  bg: "#0a0b0d", fg: "#ffffff", muted: "#8a919e", border: "#1e2025",
  brand: "#3ecf8e", brandFg: "#06140e", pos: "#3ecf8e", neg: "#f0616d", night: false,
};

/** Pixel-hills cards while the market is open: the site's light mode. */
export const DAY: OgTheme = {
  bg: "#ffffff", fg: "#0a0b0d", muted: "#5b616e", border: "#eceef1",
  brand: "#037a68", brandFg: "#ffffff", pos: "#0a8f4f", neg: "#cf202f", night: false,
};

/** Pixel-hills cards after the close: the landing page's night sky. */
export const NIGHT: OgTheme = {
  bg: "#0b2422", fg: "#ffffff", muted: "#9cc3bc", border: "#1a524b",
  brand: "#037a68", brandFg: "#ffffff", pos: "#5be3a4", neg: "#ff8a93", night: true,
};

export const OG_SIZE = { width: 1200, height: 630 } as const;
