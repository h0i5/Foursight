/**
 * The phone tab bar's icons (Rune Icons), each drawn twice: in the site's icon style for the
 * other tabs and filled for the tab you're on. The tab bar stacks both and crossfades them, so
 * switching tabs never swaps an icon in a single frame.
 */
export const TAB_ICONS: Record<string, string> = {
  "/dashboard": "Home",
  "/stocks": "Compass",
  "/portfolio": "ChartPie",
  "/watchlist": "Star",
};
