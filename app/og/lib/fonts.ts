import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * The site's two typefaces for the cards: TASA Orbiter for headings and figures, Geist for text.
 * Both are under the SIL Open Font License; the files are the latin sets from Google Fonts.
 * If a file can't be read, the card still draws in next/og's built-in font.
 *
 * On Node (Vercel, next start) the files are read from disk. Cloudflare Workers have no disk, so
 * there they come from the Worker's static assets (app/og/fonts is copied to public/og-fonts at build).
 */
type Font = { name: string; data: ArrayBuffer; weight: 400 | 600 | 700 | 800; style: "normal" };

const FILES: [string, Font["weight"], string][] = [
  ["Orbiter", 700, "orbiter-700.ttf"],
  ["Orbiter", 800, "orbiter-800.ttf"],
  ["Geist", 400, "geist-400.ttf"],
  ["Geist", 600, "geist-600.ttf"],
];

async function fromDisk(file: string): Promise<ArrayBuffer> {
  const buf = await readFile(join(process.cwd(), "app/og/fonts", file));
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

async function fromAssets(file: string): Promise<ArrayBuffer> {
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const { env } = await getCloudflareContext({ async: true });
  const assets = (env as { ASSETS?: { fetch: (u: string) => Promise<Response> } }).ASSETS;
  if (!assets) throw new Error("no ASSETS binding");
  const res = await assets.fetch(`https://assets.local/og-fonts/${file}`);
  if (!res.ok) throw new Error(`font ${file}: ${res.status}`);
  return res.arrayBuffer();
}

const load = (file: string) => fromDisk(file).catch(() => fromAssets(file));

let cached: Promise<Font[]> | null = null;

export function ogFonts(): Promise<Font[]> {
  cached ??= Promise.all(
    FILES.map(async ([name, weight, file]) => ({ name, weight, style: "normal" as const, data: await load(file) }))
  ).catch(() => {
    cached = null;
    return [];
  });
  return cached;
}
