import type { Point } from "@/app/lib/api";

export type Candle = { t: number; o: number; h: number; l: number; c: number };

/**
 * Groups close prices into about `target` candles. Each candle opens at the
 * previous candle's close, so the bodies join up the way a real chart's do.
 */
export function toCandles(pts: Point[], target = 60): Candle[] {
  if (pts.length < 2) return [];
  const size = Math.max(1, Math.ceil(pts.length / target));
  const out: Candle[] = [];
  let prev = pts[0][1];
  for (let i = 0; i < pts.length; i += size) {
    const chunk = pts.slice(i, i + size);
    const closes = chunk.map((p) => p[1]);
    const c = closes[closes.length - 1];
    const t = chunk[chunk.length - 1][0];
    // The chart needs strictly increasing times.
    if (out.length && Math.floor(t / 1000) <= Math.floor(out[out.length - 1].t / 1000)) continue;
    out.push({ t, o: prev, h: Math.max(prev, ...closes), l: Math.min(prev, ...closes), c });
    prev = c;
  }
  return out;
}
