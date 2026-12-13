/**
 * The live figures the cards show, fetched on the server with plain fetch. Every call has a short
 * timeout and returns null on any failure, so a slow backend gives a plainer card, never a broken one.
 */
import { API_URL } from "@/app/lib/config";
import { SITE_URL } from "@/app/lib/site";
import logoMap from "@/app/lib/logo-map.json";

const TIMEOUT = 4000;

async function post(path: string, body: unknown): Promise<any | null> {
  try {
    const res = await fetch(API_URL + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: SITE_URL },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT),
      cache: "no-store",
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? parseFloat(v) : (v as number);
  return Number.isFinite(n) ? n : null;
};

export type OgQuote = { ltp: number; change: number; changePct: number; time: number | null };

export async function stockQuote(symbol: string): Promise<OgQuote | null> {
  const q = (await post("/getStockQuote", { symbol: btoa(symbol) }))?.stockQuote;
  const ltp = num(q?.ltp);
  if (!ltp || ltp <= 0) return null;
  return { ltp, change: num(q.dayChange) ?? 0, changePct: num(q.dayChangePerc) ?? 0, time: num(q.tsInMillis) };
}

/** Closing prices of the latest session, oldest first, and the time of the last candle. */
export async function stockDay(symbol: string): Promise<{ closes: number[]; last: number | null }> {
  const d = await post("/getCandles", { symbol: btoa(symbol) });
  const rows: unknown[] = d?.dailyCandles?.candles ?? d?.dailyCandles?.data?.candles ?? [];
  const valid = rows
    .filter((c): c is unknown[] => Array.isArray(c) && c.length >= 2)
    .map((c) => ({ t: num(c[0]), v: num(c[1]) }))
    .filter((c): c is { t: number | null; v: number } => c.v !== null && c.v > 0);
  const t = valid.length ? valid[valid.length - 1].t : null;
  // Candle times come in seconds or milliseconds.
  const last = t === null ? null : t < 1e12 ? t * 1000 : t;
  return { closes: valid.map((c) => c.v), last };
}

export type OgMover = { name: string; changePct: number };

export async function topGainers(n = 3): Promise<OgMover[]> {
  const items: any[] = (await post("/topmovers", { size: n }))?.TOP_GAINERS?.items ?? [];
  return items
    .map((i) => ({ name: i?.company?.companyName ?? i?.company?.nseScriptCode, changePct: num(i?.stats?.dayChangePerc) }))
    .filter((m): m is OgMover => !!m.name && m.changePct !== null)
    .slice(0, n);
}

/** What an image's first bytes say it is. next/og can draw PNG, JPEG and GIF, but not WebP. */
function drawableType(b: Buffer): string | null {
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return "image/gif";
  return null;
}

async function fetchImage(url: string, init?: RequestInit): Promise<string | null> {
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT), next: { revalidate: 604800 } });
    if (!res.ok) return null;
    const body = Buffer.from(await res.arrayBuffer());
    if (body.byteLength === 0 || body.byteLength > 512 * 1024) return null;
    const type = drawableType(body);
    return type ? `data:${type};base64,${body.toString("base64")}` : null;
  } catch {
    return null;
  }
}

/**
 * A company's logo as a data URL, or null if it has none or the image host is slow.
 * Most logos are WebP, which next/og can't draw, so those go through the site's own image
 * optimizer: asked for a format other than WebP, it sends the logo back as a JPEG.
 */
export async function logoDataUrl(symbol: string, origin: string): Promise<string | null> {
  const map = logoMap as Record<string, string>;
  const url = Object.hasOwn(map, symbol) ? map[symbol] : undefined;
  if (!url?.startsWith("https://")) return null;
  if (!/\.webp$/i.test(url)) {
    const direct = await fetchImage(url);
    if (direct) return direct;
  }
  const optimized = `${origin}/_next/image?url=${encodeURIComponent(`/logo/${symbol}`)}&w=128&q=75`;
  return fetchImage(optimized, { headers: { Accept: "image/png,image/jpeg" } });
}

export type OgLeaders = { span: "week" | "month"; rows: { rank: number; name: string; handle: string; returnPct: number; pattern: number | null }[] };

/** The leaderboard's top three: this week's, or this month's early in a week nobody has traded yet. */
export async function topLeaders(): Promise<OgLeaders> {
  const v2 = API_URL.replace(/\/api\/v1\/?$/, "/api/v2");
  for (const span of ["week", "month"] as const) {
    try {
      const res = await fetch(`${v2}/leaderboard?period=${span}`, {
        headers: { Origin: SITE_URL },
        signal: AbortSignal.timeout(TIMEOUT),
        cache: "no-store",
      });
      const d: any = res.ok ? await res.json() : null;
      const rows: OgLeaders["rows"] = [];
      for (const r of d?.ready ? (d.rows as any[]).slice(0, 3) : []) {
        const returnPct = num(r?.returnPct);
        if (!r?.handle || returnPct === null) continue;
        rows.push({ rank: num(r.rank) ?? rows.length + 1, name: String(r.name || r.handle), handle: String(r.handle), returnPct, pattern: num(r.pattern) });
      }
      if (rows.length === 3) return { span, rows };
    } catch {
      // Try the next span, then draw the card without rows.
    }
  }
  return { span: "week", rows: [] };
}
