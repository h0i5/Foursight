import logoMap from "@/app/lib/logo-map.json";

/**
 * A company's logo, served from this site: /logo/RELIANCE.
 *
 * The URL comes from app/lib/logo-map.json, which a daily job builds from Groww's company data.
 * The image is fetched on the server and cached at the edge for a week, so a hotlink block or a
 * slow image host never reaches the page. A symbol with no logo gets a 404, and the Avatar shows
 * the company's letter instead.
 */
const MAP = logoMap as Record<string, string>;
const HOSTS = new Set(Object.values(MAP).map((u) => new URL(u).hostname));
const TYPES = /^image\/(png|jpeg|webp|gif|avif|svg\+xml)$/;
const MAX_BYTES = 512 * 1024;

const missing = (maxAge: number) =>
  new Response(null, { status: 404, headers: { "Cache-Control": `public, max-age=${maxAge}, s-maxage=${maxAge}` } });

export async function GET(_req: Request, { params }: { params: Promise<{ symbol: string }> }) {
  const { symbol: raw } = await params;
  const symbol = decodeURIComponent(raw).toUpperCase().slice(0, 20);
  const url = Object.hasOwn(MAP, symbol) ? MAP[symbol] : undefined;
  // No logo in the map: cache the answer for a day, since the map refreshes daily.
  if (!url) return missing(86400);

  let src: URL;
  try {
    src = new URL(url);
  } catch {
    return missing(86400);
  }
  if (src.protocol !== "https:" || !HOSTS.has(src.hostname)) return missing(86400);

  let res: Response;
  try {
    res = await fetch(src, { signal: AbortSignal.timeout(8000), next: { revalidate: 604800 } });
  } catch {
    return missing(300);
  }
  const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!res.ok || !TYPES.test(type)) return missing(3600);
  const body = await res.arrayBuffer();
  if (body.byteLength === 0 || body.byteLength > MAX_BYTES) return missing(3600);

  return new Response(body, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "public, max-age=604800, s-maxage=604800, stale-while-revalidate=2592000",
      "X-Content-Type-Options": "nosniff",
      // An SVG opened on its own can't run script or load anything.
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
