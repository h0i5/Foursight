/**
 * Shared rules for the stock logo tile (app/components/ds/Avatar.tsx and the link-preview cards).
 *
 * Every stock icon is the same rounded square. A logo sits inside it on white; a stock with no
 * logo shows the company's initials on a soft tint, picked from the symbol so it never changes.
 */

/**
 * Corner rounding, as a share of the tile's width. Soft, like an app icon, never near-square,
 * and round enough to sit well inside the site's pills: the row highlight (16px corners, 12px
 * around a 40px tile) and fully round chips. Compared at 22%, 28% and 34% inside both; 34% was
 * the one whose corners follow the pill's, while square logos still read as squares.
 */
export const TILE_RADIUS = 0.34;

/** Words that say nothing about which company it is. */
const FILLER = new Set(["LIMITED", "LTD", "THE", "OF", "AND", "CO", "COMPANY", "CORPORATION", "CORP", "PVT", "PRIVATE", "INC"]);

/**
 * The company's initials: the first letters of the first two words of its name, or one letter
 * when the name is one word, there's no name, or the tile is too small for two.
 */
export function initials(symbol: string, name?: string, max = 2): string {
  const words = (name ?? "")
    .toUpperCase()
    .replace(/&/g, " ")
    .replace(/\([^)]*\)/g, " ")
    .split(/[^A-Z0-9]+/)
    .filter((w) => w && !FILLER.has(w));
  const fromName = words.slice(0, max).map((w) => w.charAt(0)).join("");
  if (fromName) return fromName;
  return symbol.replace(/[^A-Z0-9]/gi, "").charAt(0).toUpperCase() || "?";
}

/** Muted hues that sit well beside the brand teal. */
const HUES = [174, 205, 228, 262, 330, 18, 38, 142];

/** The tint's hue for a symbol: always the same for the same stock. */
export function tintHue(symbol: string): number {
  let h = 0;
  for (let i = 0; i < symbol.length; i++) h = (h * 31 + symbol.charCodeAt(i)) >>> 0;
  return HUES[h % HUES.length];
}

/** Tint colours for the dark link-preview cards. */
export const darkTint = (hue: number) => ({ bg: `hsl(${hue} 22% 22%)`, fg: `hsl(${hue} 45% 80%)` });
