/**
 * Market data for agents: the Markdown pages, the MCP server and the agent search.
 *
 * Runs on the server only. Quotes, candles, indices and movers come from the
 * backend's public v2 market routes, which need no sign-in and read no database.
 * Search runs on the bundled symbol list here, so it never reaches the backend.
 */
import { API_URL } from "../config";
import { symbols } from "@/app/components/symbols";
import { INDICES, type IndexId, type IndexInfo } from "../indices";
import { retiredSymbol } from "../names";
import { titleCase } from "../text";

const V2 = API_URL.replace(/\/api\/v1\/?$/, "/api/v2");

export const RANGES = ["1D", "1W", "1M", "6M", "1Y", "5Y"] as const;
export type Range = (typeof RANGES)[number];

export type Quote = {
  symbol: string;
  price: number;
  prevClose: number | null;
  open: number | null;
  high: number | null;
  low: number | null;
  change: number | null;
  changePct: number | null;
  volume: number | null;
  asOf: string;
  lowerCircuit: number | null;
  upperCircuit: number | null;
};

export type IndexLevel = Omit<Quote, "symbol" | "volume" | "lowerCircuit" | "upperCircuit"> & {
  id: IndexId;
  name: string;
  exchange: "NSE" | "BSE";
  slug: string;
};

export type Mover = {
  symbol: string;
  name: string;
  price: number;
  change: number | null;
  changePct: number | null;
};

export type Candle = { time: string; open: number; high: number; low: number; close: number; volume: number };

export class MarketError extends Error {}

async function get<T>(path: string, revalidate: number | false): Promise<T> {
  let res: Response;
  try {
    const cache: RequestInit = revalidate === false ? { cache: "no-store" } : { next: { revalidate } };
    res = await fetch(V2 + path, { ...cache, signal: AbortSignal.timeout(8000) });
  } catch {
    throw new MarketError("Market data didn't answer in time. Try again in a minute.");
  }
  if (res.status === 400 || res.status === 404) {
    const body = (await res.json().catch(() => null)) as { message?: string; error?: string } | null;
    throw new MarketError(body?.message ?? body?.error ?? "That request wasn't valid.");
  }
  if (!res.ok) throw new MarketError("Market data is unavailable right now. Try again in a minute.");
  return (await res.json()) as T;
}

/**
 * For routes that answer available: false when NSE didn't respond. That answer would otherwise stay in
 * the fetch cache for the route's whole revalidate time, so read it again uncached.
 */
async function getAvailable<T extends { available?: boolean }>(path: string, revalidate: number): Promise<T> {
  const d = await get<T>(path, revalidate);
  return d.available ? d : get<T>(path, false);
}

const fin = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

function toQuote(symbol: string, q: any): Quote {
  return {
    symbol,
    price: fin(q?.price) ?? 0,
    prevClose: fin(q?.prevClose),
    open: fin(q?.open),
    high: fin(q?.high),
    low: fin(q?.low),
    change: fin(q?.change),
    changePct: fin(q?.changePct),
    volume: fin(q?.volume),
    asOf: typeof q?.asOf === "string" ? q.asOf : new Date().toISOString(),
    lowerCircuit: fin(q?.extra?.lowPriceRange),
    upperCircuit: fin(q?.extra?.highPriceRange),
  };
}

/* ─── Symbols ─────────────────────────────────────────────────────────── */

export type Listing = { symbol: string; name: string; fullName: string };

let listings: Listing[] | null = null;

/** Every NSE stock Foursight lists, one entry per symbol, in list order. */
export function allListings(): Listing[] {
  if (listings) return listings;
  const seen = new Set<string>();
  const out: Listing[] = [];
  for (const s of symbols as { Scrip: string; "Company Name": string }[]) {
    if (seen.has(s.Scrip) || retiredSymbol(s.Scrip)) continue;
    seen.add(s.Scrip);
    out.push({ symbol: s.Scrip, name: titleCase(s["Company Name"]), fullName: s["Company Name"] });
  }
  listings = out.sort((a, b) => a.symbol.localeCompare(b.symbol));
  return listings;
}

export function listing(symbol: string): Listing | undefined {
  const s = symbol.trim().toUpperCase();
  return allListings().find((l) => l.symbol === s);
}

/** Normalises a symbol an agent typed: "nse:reliance", "RELIANCE.NS" → "RELIANCE". */
export function cleanSymbol(raw: string): string {
  return raw.trim().toUpperCase().replace(/^(NSE|BSE)\s*:\s*/, "").replace(/\.(NS|BO)$/, "");
}

export type SearchHit =
  | { kind: "stock"; symbol: string; name: string; url: string }
  | { kind: "index"; id: IndexId; name: string; url: string };

/** Stocks and indices whose symbol or name matches, best first. */
export function searchListings(query: string, limit = 10, base = ""): SearchHit[] {
  base = base.replace(/\/+$/, "");
  const q = query.trim().toUpperCase();
  if (!q) return [];
  const words = q.split(/\s+/).filter(Boolean);
  const scored: { hit: SearchHit; score: number }[] = [];
  for (const i of INDICES) {
    const hay = `${i.id} ${i.name} ${i.full}`.toUpperCase();
    if (words.every((w) => hay.includes(w))) {
      const score = i.name.toUpperCase() === q || i.id === q ? 0 : 1;
      scored.push({ hit: { kind: "index", id: i.id, name: i.name, url: `${base}/indices/${i.slug}` }, score });
    }
  }
  for (const l of allListings()) {
    const name = l.fullName.toUpperCase();
    let score: number;
    if (l.symbol === q) score = 0;
    else if (l.symbol.startsWith(q)) score = 2;
    else if (name.startsWith(q)) score = 3;
    else if (words.every((w) => name.includes(w) || l.symbol.includes(w))) score = 4;
    else continue;
    scored.push({
      hit: { kind: "stock", symbol: l.symbol, name: l.name, url: `${base}/stocks/${encodeURIComponent(l.symbol)}` },
      score,
    });
  }
  return scored
    .sort((a, b) => a.score - b.score || a.hit.name.length - b.hit.name.length)
    .slice(0, limit)
    .map((s) => s.hit);
}

/* ─── Live data ───────────────────────────────────────────────────────── */

export async function quote(symbol: string): Promise<Quote> {
  const d = await get<{ quote?: unknown }>(`/market/quote?symbol=${encodeURIComponent(symbol)}`, 15);
  if (!d.quote) throw new MarketError(`No price for ${symbol} right now.`);
  return toQuote(symbol, d.quote);
}

export async function quotes(list: string[]): Promise<{ quotes: Quote[]; missing: string[] }> {
  const d = await get<{ quotes?: Record<string, unknown>; missing?: string[] }>(
    `/market/quotes?symbols=${list.map(encodeURIComponent).join(",")}`,
    15,
  );
  const out = Object.entries(d.quotes ?? {}).map(([s, q]) => toQuote(s, q));
  return { quotes: out, missing: d.missing ?? [] };
}

export async function indexLevels(): Promise<IndexLevel[]> {
  const d = await get<{ indices?: { id: IndexId; quote: any }[] }>("/market/indices", 15);
  const out: IndexLevel[] = [];
  for (const row of d.indices ?? []) {
    const info = INDICES.find((i) => i.id === row.id);
    const q = row.quote;
    if (!info || !q || !(fin(q.price) ?? 0)) continue;
    const { symbol: _s, volume: _v, lowerCircuit: _l, upperCircuit: _u, ...rest } = toQuote(row.id, q);
    out.push({ ...rest, id: info.id, name: info.name, exchange: info.exchange, slug: info.slug });
  }
  return out;
}

function toCandles(rows: unknown[] | undefined): Candle[] {
  const out: Candle[] = [];
  for (const r of rows ?? []) {
    if (!Array.isArray(r) || r.length < 5) continue;
    const [t, o, h, l, c, v] = r.map(fin);
    if (t === null || c === null) continue;
    out.push({ time: new Date(t).toISOString(), open: o ?? c, high: h ?? c, low: l ?? c, close: c, volume: v ?? 0 });
  }
  return out.sort((a, b) => a.time.localeCompare(b.time));
}

export async function candles(symbol: string, range: Range): Promise<Candle[]> {
  const d = await get<{ candles?: unknown[] }>(`/market/candles?symbol=${encodeURIComponent(symbol)}&range=${range}`, 60);
  return toCandles(d.candles);
}

export async function indexCandles(id: IndexId, range: Range): Promise<Candle[]> {
  const d = await get<{ candles?: unknown[] }>(`/market/indices/${id}/candles?range=${range}`, 60);
  return toCandles(d.candles);
}

export const CAPS = { large: "LARGECAP", mid: "MIDCAP", small: "SMALLCAP" } as const;
export const MOVER_KINDS = { gainers: "TOP_GAINERS", losers: "TOP_LOSERS", volume: "TRADED_BY_VOLUME" } as const;

export async function movers(kind: keyof typeof MOVER_KINDS, cap: keyof typeof CAPS, size = 10): Promise<Mover[]> {
  const d = await get<{ movers?: any[] }>(
    `/market/movers?cap=${CAPS[cap]}&type=${MOVER_KINDS[kind]}&size=${size}`,
    60,
  );
  return (d.movers ?? [])
    .filter((m) => m?.symbol)
    .map((m) => ({
      symbol: m.symbol,
      name: titleCase(m.name ?? m.symbol),
      price: fin(m.price) ?? 0,
      change: fin(m.change),
      changePct: fin(m.changePct),
    }));
}

/* ─── Company data ────────────────────────────────────────────────────── */

export type Filing = { id: string; category: string; summary: string | null; time: string; url: string | null };

/** A stock's latest NSE filings, newest first. available is false when NSE couldn't be reached. */
export async function filings(symbol: string, limit = 10): Promise<{ available: boolean; filings: Filing[] }> {
  const d = await getAvailable<{ available?: boolean; filings?: Filing[] }>(`/market/filings?symbol=${encodeURIComponent(symbol)}&limit=${limit}`, 300);
  return { available: !!d.available, filings: Array.isArray(d.filings) ? d.filings : [] };
}

/**
 * One quarter's shareholding pattern, as percent of all shares. fii, dii and mf are null when unread.
 * encumbered is the percent of the promoters' own shares pledged or otherwise encumbered.
 */
export type Holders = {
  date: string;
  promoter: number;
  fii: number | null;
  dii: number | null;
  mf: number | null;
  others: number;
  encumbered?: number | null;
};

/** The latest quarter's shareholding pattern and the one before, newest first. */
export async function shareholding(symbol: string): Promise<{ available: boolean; quarters: Holders[] }> {
  const d = await getAvailable<{ available?: boolean; quarters?: Holders[] }>(`/market/shareholding?symbol=${encodeURIComponent(symbol)}`, 3600);
  return { available: !!d.available, quarters: Array.isArray(d.quarters) ? d.quarters : [] };
}

/** Today's market map for Nifty 50, 100 or 500: sectors and their stocks, biggest first. */
export async function marketMap(universe: "50" | "100" | "500"): Promise<Record<string, unknown>> {
  const d = await getAvailable<Record<string, unknown> & { available?: boolean }>(`/market/map?universe=${universe}`, 60);
  const { source: _s, missing: _m, ...rest } = d;
  return { ...rest, available: !!d.available };
}

/** The backend's other company-data routes, each read with ?symbol= and passed on as it answers. */
export const COMPANY_ROUTES = { company: 1800, financials: 1800, peers: 3600, delivery: 900, insider: 1800, deals: 900 } as const;
export type CompanyRoute = keyof typeof COMPANY_ROUTES;

export async function companyData(route: CompanyRoute, symbol: string): Promise<Record<string, unknown>> {
  const d = await getAvailable<Record<string, unknown> & { available?: boolean }>(`/market/${route}?symbol=${encodeURIComponent(symbol)}`, COMPANY_ROUTES[route]);
  const { source: _s, ...rest } = d;
  return { ...rest, available: !!d.available };
}

export function indexInfo(idOrSlug: string): IndexInfo | undefined {
  const k = idOrSlug.trim().toUpperCase();
  return INDICES.find((i) => i.id === k || i.slug.toUpperCase() === k || i.name.toUpperCase() === k);
}

/* ─── Formatting ──────────────────────────────────────────────────────── */

const inr = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const rupees = (n: number | null) => (n === null ? "n/a" : `₹${inr.format(n)}`);
export const points = (n: number | null) => (n === null ? "n/a" : inr.format(n));
export const pct = (n: number | null) => (n === null ? "n/a" : `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`);
export const signed = (n: number | null, unit = "") =>
  n === null ? "n/a" : `${n >= 0 ? "+" : "−"}${unit}${inr.format(Math.abs(n))}`;
export const istTime = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso)) + " IST";
