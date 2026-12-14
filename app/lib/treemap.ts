/** A rectangle in pixels. */
export type Rect = { x: number; y: number; w: number; h: number };

function worst(row: number[], side: number) {
  const s = row.reduce((a, b) => a + b, 0);
  let m = 0;
  for (const r of row) m = Math.max(m, (side * side * r) / (s * s), (s * s) / (side * side * r));
  return m;
}

/**
 * Squarified treemap (Bruls, Huizing, van Wijk): one rectangle per value, in the order given,
 * each with an area in proportion to its value and as close to square as the row allows.
 * Pass values biggest first for the best shapes.
 */
export function squarify(values: number[], box: Rect): Rect[] {
  const total = values.reduce((a, b) => a + Math.max(0, b), 0);
  if (total <= 0 || box.w <= 0 || box.h <= 0) return values.map(() => ({ x: box.x, y: box.y, w: 0, h: 0 }));
  const scale = (box.w * box.h) / total;
  const areas = values.map((v) => Math.max(0, v) * scale);
  let { x, y, w, h } = box;
  const out: Rect[] = [];
  let i = 0;
  while (i < areas.length) {
    const side = Math.min(w, h);
    const row = [areas[i++]];
    while (i < areas.length && worst([...row, areas[i]], side) <= worst(row, side)) row.push(areas[i++]);
    const s = row.reduce((a, b) => a + b, 0);
    if (w >= h) {
      const cw = h > 0 ? s / h : 0;
      let yy = y;
      for (const r of row) {
        const rh = cw > 0 ? r / cw : 0;
        out.push({ x, y: yy, w: cw, h: rh });
        yy += rh;
      }
      x += cw;
      w -= cw;
    } else {
      const rh = w > 0 ? s / w : 0;
      let xx = x;
      for (const r of row) {
        const rw = rh > 0 ? r / rh : 0;
        out.push({ x: xx, y, w: rw, h: rh });
        xx += rw;
      }
      y += rh;
      h -= rh;
    }
  }
  return out;
}

/**
 * How strongly a tile is coloured, 0 to 1: today's change, full strength at ±3%.
 * `ink` picks the text colour the tile needs (globals.css, .map-tile).
 */
export function tileTone(changePct: number): { t: number; ink: 0 | 1 | 2; up: boolean | null } {
  if (Math.abs(changePct) < 0.05) return { t: 0, ink: 0, up: null };
  const t = Math.min(Math.abs(changePct) / 3, 1);
  return { t, ink: t >= 0.71 ? 2 : t > 0.405 ? 1 : 0, up: changePct > 0 };
}
