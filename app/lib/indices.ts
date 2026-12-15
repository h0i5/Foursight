/**
 * Market indices: Nifty 50, Sensex and the others in the index strip.
 *
 * They come from the backend's v2 market routes, which need no sign-in and no
 * database reads. Index levels are points, not rupees.
 */
import { API_URL } from "./config";
import type { Candles, Point, Range } from "./api";

export type IndexId = "NIFTY" | "SENSEX" | "BANKNIFTY" | "FINNIFTY" | "NIFTYMIDSELECT";

export type IndexInfo = {
  id: IndexId;
  slug: string;
  /** The name the site shows, as in the index strip. */
  name: string;
  /** The index's full official name. */
  full: string;
  exchange: "NSE" | "BSE";
  /** Short tag on the index icon, beside the exchange mark. */
  badge: string;
  /** An ETF that tracks the index, for people who want to trade it. */
  etf?: string;
};

export const INDICES: IndexInfo[] = [
  { id: "NIFTY", slug: "nifty-50", name: "Nifty 50", full: "NIFTY 50", exchange: "NSE", badge: "50", etf: "NIFTYBEES" },
  { id: "SENSEX", slug: "sensex", name: "Sensex", full: "BSE SENSEX", exchange: "BSE", badge: "30", etf: "SENSEXIETF" },
  { id: "BANKNIFTY", slug: "nifty-bank", name: "Bank Nifty", full: "NIFTY BANK", exchange: "NSE", badge: "BANK", etf: "BANKBEES" },
  { id: "FINNIFTY", slug: "nifty-financial-services", name: "Fin Nifty", full: "NIFTY FINANCIAL SERVICES", exchange: "NSE", badge: "FIN" },
  { id: "NIFTYMIDSELECT", slug: "nifty-midcap-select", name: "Midcap Select", full: "NIFTY MIDCAP SELECT", exchange: "NSE", badge: "MID", etf: "MIDSELIETF" },
];

export const indexBySlug = (slug: string) => INDICES.find((i) => i.slug === slug.toLowerCase());
/** The index page for a name shown in the index strip ("Nifty 50", "Sensex"…). */
export const indexByName = (name: string) => INDICES.find((x) => x.name === name);

export const indexHref = (name: string) => {
  const i = INDICES.find((x) => x.name === name);
  return i ? `/indices/${i.slug}` : undefined;
};

export type IndexQuote = {
  id: IndexId;
  value: number;
  prevClose: number | null;
  open: number | null;
  high: number | null;
  low: number | null;
  change: number;
  changePct: number;
};

/** The v2 routes sit next to v1 on the same backend. */
const V2 = API_URL.replace(/\/api\/v1\/?$/, "/api/v2");

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(V2 + path);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

const fin = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Every index's level and day change. Indices nobody could price are left out. */
export async function getIndexQuotes(): Promise<Partial<Record<IndexId, IndexQuote>>> {
  const d = await getJson<{ indices?: { id: IndexId; quote: any }[] }>("/market/indices");
  const out: Partial<Record<IndexId, IndexQuote>> = {};
  for (const row of d.indices ?? []) {
    const q = row.quote;
    const value = fin(q?.price);
    if (!q || value === null || value <= 0) continue;
    const prevClose = fin(q.prevClose);
    const change = fin(q.change) ?? (prevClose ? value - prevClose : 0);
    out[row.id] = {
      id: row.id,
      value,
      prevClose,
      open: fin(q.open),
      high: fin(q.high),
      low: fin(q.low),
      change,
      changePct: fin(q.changePct) ?? (prevClose ? (change / prevClose) * 100 : 0),
    };
  }
  return out;
}

const RANGES: Range[] = ["1D", "1W", "1M", "1Y"];

/** Closing levels for each chart range. A range that fails comes back empty. */
export async function getIndexCandles(id: IndexId): Promise<Candles> {
  const series = await Promise.all(
    RANGES.map((r) =>
      getJson<{ candles?: unknown[] }>(`/market/indices/${id}/candles?range=${r}`)
        .then((s) => toPoints(s.candles))
        .catch(() => [] as Point[])
    )
  );
  return Object.fromEntries(RANGES.map((r, i) => [r, series[i]])) as Candles;
}

/** Just today's line, for the small cards on the dashboard. */
export async function getIndexDay(id: IndexId): Promise<Point[]> {
  return getJson<{ candles?: unknown[] }>(`/market/indices/${id}/candles?range=1D`)
    .then((s) => toPoints(s.candles))
    .catch(() => [] as Point[]);
}

/** [time ms, open, high, low, close, volume] rows to [time ms, close]. */
function toPoints(rows: unknown[] | undefined): Point[] {
  const out: Point[] = [];
  for (const r of rows ?? []) {
    if (!Array.isArray(r) || r.length < 5) continue;
    const t = fin(r[0]), c = fin(r[4]);
    if (t !== null && c !== null && c > 0) out.push([t, c]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

/** A year of closing levels, for the footer's closing bars. Empty if it can't be read. */
export async function getIndexYear(id: IndexId): Promise<Point[]> {
  return getJson<{ candles?: unknown[] }>(`/market/indices/${id}/candles?range=1Y`)
    .then((s) => toPoints(s.candles))
    .catch(() => [] as Point[]);
}
