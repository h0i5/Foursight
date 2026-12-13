/**
 * SVG drawings for the link-preview cards, as strings. next/og draws an SVG best when it gets one
 * whole image, so the chart line and the pixel hills are built here and passed in as data URLs.
 */
import type { OgTheme } from "./theme";

export const svgUrl = (svg: string) => "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");

/** Foursight's mark: the price line and binoculars, white on a brand-coloured rounded square lit from above. */
export function markSvg(t: OgTheme) {
  const ink = t.brandFg, hole = t.brand;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.30"/><stop offset="0.55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.22"/></linearGradient><linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.75"/><stop offset="0.18" stop-color="#fff" stop-opacity="0"/><stop offset="0.82" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.35"/></linearGradient></defs><rect width="100" height="100" rx="28" fill="${t.brand}"/><rect width="100" height="100" rx="28" fill="url(#s)" opacity="0.6"/><rect x="1" y="1" width="98" height="98" rx="27" fill="none" stroke="url(#r)" stroke-width="2" opacity="0.55"/><polyline points="20,70 40,50 54,66 80,38" fill="none" stroke="${ink}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><g fill="${ink}"><circle cx="50" cy="40" r="4.6"/><circle cx="59.5" cy="40" r="4.6"/><rect x="50" y="35.6" width="9.5" height="5"/><rect x="47.8" y="31.4" width="4.4" height="4.4"/><rect x="57.3" y="31.4" width="4.4" height="4.4"/></g><g fill="${hole}"><circle cx="50" cy="40.6" r="2"/><circle cx="59.5" cy="40.6" r="2"/></g></svg>`;
}

/** NSE's octagon mark, as in app/components/ds/IndexIcon.tsx. */
const P: Record<string, [number, number]> = {
  N: [0, -102], NE: [71, -72], E: [103, 0], SE: [71, 72], S: [0, 102], SW: [-70, 72], W: [-102, 0], NW: [-70, -72],
  iT: [0, -45], iR: [45, 0], iB: [0, 45], iL: [-45, 0],
};
const NSE_PARTS: [string, string][] = [
  ["NW N NE iT", "#E76E25"], ["NE iR iT", "#3B2E7D"], ["NE E SE iR", "#E76E25"], ["SE iB iR", "#EFB31D"],
  ["SE S SW iB", "#E22028"], ["SW iL iB", "#EFB31D"], ["SW W NW iL", "#E22028"], ["NW iT iL", "#EFB31D"],
];
export const nseSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-104 -104 208 208">${NSE_PARTS.map(
  ([p, f]) => `<polygon fill="${f}" points="${p.split(" ").map((k) => P[k].join(",")).join(" ")}"/>`
).join("")}</svg>`;

/** BSE's flame, drawn beside the word "BSE" set in Geist. */
export const bseFlameSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="40 0 16 30"><defs><linearGradient id="g" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0.1" stop-color="#FFCA01"/><stop offset="0.85" stop-color="#F16421"/></linearGradient></defs><path fill="url(#g)" d="M46.6 3.2C43.4 7.6 43.6 12 46.6 15.2c2 2.1 4 3.1 4 5.4 2.4-1.6 3.6-4.2 2.8-7-1-3.4-5.8-5.2-6.8-10.4Z"/><path fill="#D2232A" d="M50.6 20.6c1.4-.4 2.6-1 3.4-1.8-.4 4.6-4.4 7.6-10.6 8.2l1-3.8c2.6-.2 4.6-1.2 6.2-2.6Z"/></svg>`;

/** A price line with a fading area under it, smoothed a little so a busy day still reads. */
export function sparkSvg(raw: number[], w: number, h: number, color: string) {
  const stroke = 5, padTop = 12, padBottom = 28;
  const vals = raw.map((_, i) => {
    const s = raw.slice(Math.max(0, i - 2), i + 3);
    return s.reduce((a, b) => a + b, 0) / s.length;
  });
  const min = Math.min(...vals), max = Math.max(...vals);
  const x = (i: number) => (i / (vals.length - 1)) * w;
  const y = (v: number) => padTop + (1 - (v - min) / (max - min || 1)) * (h - padTop - padBottom - stroke);
  const line = "M" + vals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" L");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity="0.28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${line} L${w},${h} L0,${h} Z" fill="url(#a)"/><path d="${line}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

/* ─── Pixel hills, ported from app/components/landing/pixel.tsx ──────── */

const rand = (i: number) => {
  const x = Math.sin(i * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};
function toColumns(values: number[], n: number, lo: number, hi: number): number[] {
  if (values.length < 2) return Array.from({ length: n }, (_, i) => Math.round(lo + (hi - lo) * (0.45 + 0.2 * Math.sin(i / 9))));
  const min = Math.min(...values), max = Math.max(...values);
  return Array.from({ length: n }, (_, i) => {
    const t = (i / (n - 1)) * (values.length - 1);
    const a = Math.floor(t), b = Math.min(values.length - 1, a + 1);
    const v = values[a] + (values[b] - values[a]) * (t - a);
    return Math.round(lo + ((v - min) / (max - min || 1)) * (hi - lo));
  });
}
const smooth = (v: number[], k: number) =>
  v.map((_, i) => {
    const s = v.slice(Math.max(0, i - k), i + k + 1);
    return s.reduce((a, b) => a + b, 0) / s.length;
  });
function ridge(hs: number[], rows: number, fill: string) {
  let out = "", start = 0;
  for (let i = 1; i <= hs.length; i++) {
    if (i === hs.length || hs[i] !== hs[start]) {
      out += `<rect x="${start}" y="${rows - hs[start]}" width="${i - start}" height="${hs[start]}"/>`;
      start = i;
    }
  }
  return `<g fill="${fill}">${out}</g>`;
}
const AWAKE = ["..XXX..", ".XXXXX.", "XWWXWWX", "XWPXWPX", "XXXXXXX", ".XXXXX.", ".X...X."];
const ASLEEP = ["..XXX..", ".XXXXX.", "XXXXXXX", "XWWXWWX", "XXXXXXX", ".XXXXX.", ".X...X."];
const Z = ["#####", "...#.", "..#..", ".#...", "#####"];
const zz = (x: number, y: number, fill: string, op = 1) =>
  `<g fill="${fill}" fill-opacity="${op}">` +
  Z.flatMap((row, r) => [...row].map((c, k) => (c === "#" ? `<rect x="${x + k}" y="${y + r}" width="1" height="1"/>` : ""))).join("") +
  "</g>";
function critter(awake: boolean, body: string, lens: string) {
  let s = "";
  (awake ? AWAKE : ASLEEP).forEach((row, r) =>
    [...row].forEach((c, k) => {
      if (c !== ".") s += `<rect x="${k}" y="${r}" width="1" height="1" fill="${c === "W" ? lens : body}"/>`;
    })
  );
  if (!awake) s += zz(8, -5, body) + zz(13, -11, body, 0.7);
  return s;
}
const hex = (c: string, a: number) => c + Math.round(a * 255).toString(16).padStart(2, "0");

/**
 * The landing page's landscape, whose front hills are a real price line. Day while the market is
 * open (the critter's up), night after the close (asleep, under stars).
 */
export function hillsSvg(raw: number[], t: OgTheme, { cols = 120, rows = 28, w = 1200, h = 280, critterAt = 0.72 } = {}) {
  const awake = !t.night;
  const values = smooth(raw, 1);
  const front = toColumns(values, cols, 5, rows * 0.6);
  const back = toColumns(smooth([...values].reverse(), Math.max(2, Math.round(values.length / 12))), cols, rows * 0.3, rows * 0.66);
  const far = toColumns(smooth(values, Math.max(3, Math.round(values.length / 6))), cols, rows * 0.42, rows * 0.76);
  const lo = Math.round(cols * (critterAt - 0.12)), hi = Math.round(cols * (critterAt + 0.12));
  let peak = lo;
  for (let i = lo; i < hi; i++) if (front[i] > front[peak]) peak = i;
  const pal = t.night
    ? { far: "#24675e", back: "#1a524b", front: "#0d3531", edge: "#ffffff1a", speck: "#00000040" }
    : { far: hex(t.brand, 0.1), back: hex(t.brand, 0.22), front: t.brand, edge: hex(t.bg, 0.28), speck: hex(t.fg, 0.16) };
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cols} ${rows}" width="${w}" height="${h}" preserveAspectRatio="xMidYMax slice" shape-rendering="crispEdges">`;
  s += ridge(far, rows, pal.far) + ridge(back, rows, pal.back) + ridge(front, rows, pal.front);
  s += `<g fill="${pal.edge}">` + front.map((fh, i) => `<rect x="${i}" y="${rows - fh}" width="1" height="1"/>`).join("") + "</g>";
  s += `<g fill="${pal.speck}">` + front.map((fh, i) => (fh > 6 && rand(i + 3) > 0.7 ? `<rect x="${i}" y="${rows - fh + 2 + Math.floor(rand(i + 5) * (fh - 4))}" width="1" height="1"/>` : "")).join("") + "</g>";
  s += `<g transform="translate(${peak - 3} ${rows - front[peak] - 7})">${critter(awake, t.night ? "#f4ecd0" : t.fg, t.night ? "#0d3531" : t.bg)}</g>`;
  return s + "</svg>";
}

/** The night sky behind a whole card: flat teal bands, a few stars and a crescent moon. */
export function nightSkySvg(w: number, h: number) {
  const SKY = ["#071c1b", "#0a2725", "#0e3230", "#133e3a", "#194b45", "#205750", "#28645b", "#327166"];
  const cols = 120, rows = Math.round((cols * h) / w);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cols} ${rows}" width="${w}" height="${h}" preserveAspectRatio="none" shape-rendering="crispEdges">`;
  SKY.forEach((c, i) => (s += `<rect x="0" y="${(i * rows) / SKY.length}" width="${cols}" height="${rows / SKY.length + 0.5}" fill="${c}"/>`));
  for (let i = 0; i < 30; i++) {
    // Stars stay on the right half, clear of the card's text.
    s += `<rect x="${Math.floor(cols * 0.55 + rand(i + 1) * cols * 0.45)}" y="${Math.floor(rand(i + 99) * rows * 0.55)}" width="1" height="1" fill="#ffffff" fill-opacity="${(0.3 + rand(i + 7) * 0.6).toFixed(2)}"/>`;
  }
  s += `<g transform="translate(${cols - 16} 5)" fill="#f4ecd0"><rect x="2" y="0" width="3" height="1"/><rect x="1" y="1" width="2" height="1"/><rect x="0" y="2" width="2" height="3"/><rect x="1" y="5" width="2" height="1"/><rect x="2" y="6" width="3" height="1"/></g>`;
  return s + "</svg>";
}
