import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * The site's two typefaces for the cards: TASA Orbiter for headings and figures, Geist for text.
 * Both are under the SIL Open Font License; the files are the latin sets from Google Fonts.
 * If a file can't be read, the card still draws in next/og's built-in font.
 */
type Font = { name: string; data: Buffer; weight: 400 | 600 | 700 | 800; style: "normal" };

const FILES: [string, Font["weight"], string][] = [
  ["Orbiter", 700, "orbiter-700.ttf"],
  ["Orbiter", 800, "orbiter-800.ttf"],
  ["Geist", 400, "geist-400.ttf"],
  ["Geist", 600, "geist-600.ttf"],
];

let cached: Promise<Font[]> | null = null;

export function ogFonts(): Promise<Font[]> {
  cached ??= Promise.all(
    FILES.map(async ([name, weight, file]) => ({
      name,
      weight,
      style: "normal" as const,
      data: await readFile(join(process.cwd(), "app/og/fonts", file)),
    }))
  ).catch(() => {
    cached = null;
    return [];
  });
  return cached;
}
