import type { CSSProperties } from "react";

/**
 * The /agents load animation (`.rise-in` in globals.css) for pages that show no live data:
 * sign-in, sign-up, Terms, Privacy, Credits, the 404. Give the piece `className="rise-in"`
 * and `style={riseAt(n)}`; piece n starts n × 60 ms after the first, so the page settles
 * top to bottom. Opacity, transform and blur only, so nothing moves in the layout, and the
 * text is in the page's HTML from the start. Pages that show prices or accounts don't use it:
 * they stay as fast as they are.
 */
export function riseAt(step: number): CSSProperties {
  return { "--d": `${(Math.max(0, step) * 0.06).toFixed(2)}s` } as CSSProperties;
}
