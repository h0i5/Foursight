/**
 * The ten avatar patterns from app/components/ds/PatternAvatar.tsx as SVG strings, for the
 * link-preview cards (that file is a client component, so the cards can't use it). Keep the two
 * in step: same shapes, same order, and the --avatar-* colours from globals.css.
 */

const LIGHT = ["rgb(223,241,236)", "rgb(159,214,198)", "rgb(3,122,104)", "rgb(6,53,46)"];
const DARK = ["rgb(18,48,42)", "rgb(31,107,88)", "rgb(62,207,142)", "rgb(196,243,220)"];

const COUNT = 10;

/** The pattern a person gets until they pick one, as patternFor in PatternAvatar.tsx. */
export function patternFor(seed: string): number {
  let h = 2166136261;
  for (const ch of seed.toLowerCase()) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % COUNT;
}

const ray = (i: number, r = 50) => `${32 + r * Math.cos((i * Math.PI) / 6)} ${32 + r * Math.sin((i * Math.PI) / 6)}`;

function body(i: number, [A, B, C, D]: string[]): string {
  // Ids carry the pattern number: next/og may inline every picture into one SVG.
  const bg = (fill = A) => `<rect width="64" height="64" fill="${fill}"/>`;
  const tile = (w: number, h: number, rot: number, inner: string, under = A) =>
    `<defs><pattern id="p${i}" width="${w}" height="${h}" patternUnits="userSpaceOnUse" patternTransform="rotate(${rot})">${inner}</pattern></defs>${bg(under)}<rect width="64" height="64" fill="url(#p${i})"/>`;
  switch (i) {
    case 0: return tile(8, 8, 45, `<rect width="4" height="8" fill="${C}"/>`);
    case 1: return tile(10, 10, 0, `<circle cx="5" cy="5" r="2.6" fill="${C}"/>`);
    case 2: return bg() + [28, 20, 12].map((r, k) => `<circle cx="22" cy="42" r="${r}" fill="none" stroke="${[B, C, D][k]}" stroke-width="5"/>`).join("");
    case 3: return tile(16, 16, 45, `<rect width="8" height="8" fill="${C}"/><rect x="8" y="8" width="8" height="8" fill="${C}"/>`, B);
    case 4:
      return bg() + [18, 30, 42].map((y, k) => `<path d="M-4 ${y}c8-8 12-8 18 0s10 8 18 0 10-8 18 0 10 8 18 0" fill="none" stroke="${[B, C, D][k]}" stroke-width="5" stroke-linecap="round"/>`).join("");
    case 5:
      return bg() + [20, 34, 48].map((y, r) => [0, 1, 2, 3, 4].map((k) => `<path d="M${k * 16 - (r % 2) * 8} ${y}a8 8 0 0 1 16 0z" fill="${[B, C, D][r]}"/>`).join("")).join("");
    case 6: return tile(14, 14, 0, `<path d="M0 0l14 14M14 0L0 14" stroke="${C}" stroke-width="3"/>`);
    case 7:
      return bg() + Array.from({ length: 12 }, (_, k) => `<path d="M32 32L${ray(k)}L${ray(k + 0.5)}z" fill="${k % 2 ? B : C}"/>`).join("") + `<circle cx="32" cy="32" r="6" fill="${D}"/>`;
    case 8: return bg() + `<rect y="16" width="64" height="16" fill="${B}"/><rect y="32" width="64" height="16" fill="${C}"/><rect y="48" width="64" height="16" fill="${D}"/>`;
    default: return tile(16, 16, 0, `<path d="M8 3v10M3 8h10" stroke="${C}" stroke-width="3" stroke-linecap="round"/>`);
  }
}

/** Pattern `index` in a circle, in light or dark colours. */
export function patternSvg(index: number, dark: boolean): string {
  const i = ((index % COUNT) + COUNT) % COUNT;
  // The drawing fills a circle as a pattern, so nothing spills past the round edge.
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><pattern id="pa${i}" width="64" height="64" patternUnits="userSpaceOnUse">${body(i, dark ? DARK : LIGHT)}</pattern></defs><circle cx="32" cy="32" r="32" fill="url(#pa${i})"/></svg>`;
}
