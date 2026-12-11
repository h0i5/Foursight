/**
 * Market data. Every function returns plain, typed values so pages never read
 * the backend's raw (Groww-shaped) responses. Today these call the v1 routes,
 * which both the live Worker and the revamped one serve; when the revamp is
 * live they can move to /api/v2/market here without any page changing.
 */
import { API_V1 } from "./config";
import { request } from "./http";
import { toMillis } from "./format";

type Signal = { signal?: AbortSignal };

export type Quote = {
  symbol: string;
  price: number;
  open: number | null;
  high: number | null;
  low: number | null;
  prevClose: number | null;
  change: number | null;
  changePct: number | null;
  volume: number | null;
  /** When the price was last updated, in milliseconds. */
  time: number | null;
  /** Which provider answered (upstox, groww or yahoo), when the server says. */
  source: string | null;
};

/** One point on a price chart: time in milliseconds and the price. */
export type ChartPoint = { time: number; price: number };
export type ChartRange = "1D" | "1W" | "1M" | "1Y";
export type Charts = Record<ChartRange, ChartPoint[]>;

export type IndexQuote = {
  id: string;
  name: string;
  value: number;
  change: number | null;
  changePct: number | null;
};

export type Mover = {
  symbol: string;
  name: string | null;
  logoUrl: string | null;
  price: number;
  change: number | null;
  changePct: number | null;
};

export type Movers = { gainers: Mover[]; losers: Mover[]; volume: Mover[] };
export type MoversByCap = Record<"large" | "mid" | "small", { gainers: Mover[]; losers: Mover[] }>;

export type Depth = { buy: { price: number; qty: number }[]; sell: { price: number; qty: number }[]; time: number | null };

export type MarketCapRow = {
  symbol: string;
  name: string | null;
  marketCap: number | null;
  price: number | null;
  change: number | null;
  changePct: number | null;
  yearHigh: number | null;
};

export type NewsItem = { title: string; url: string; source: string | null; publishedAt: number | null; imageUrl: string | null };

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const httpsUrl = (v: unknown): string | null => (typeof v === "string" && v.startsWith("https://") ? v : null);

/** The v1 routes take the symbol base64-encoded. */
const encodeSymbol = (symbol: string) => btoa(String.fromCharCode(...new TextEncoder().encode(symbol)));

export function toQuote(symbol: string, raw: any): Quote | null {
  const price = num(raw?.ltp ?? raw?.value);
  if (price === null) return null;
  return {
    symbol: str(raw?.symbol) ?? symbol,
    price,
    open: num(raw?.open),
    high: num(raw?.high),
    low: num(raw?.low),
    prevClose: num(raw?.close),
    change: num(raw?.dayChange),
    changePct: num(raw?.dayChangePerc),
    volume: num(raw?.volume),
    time: toMillis(num(raw?.tsInMillis) ?? undefined),
    source: str(raw?.source),
  };
}

export async function getQuote(symbol: string, opts: Signal = {}): Promise<Quote | null> {
  const r = await request<any>(`${API_V1}/getStockQuote`, { body: { symbol: encodeSymbol(symbol) }, ...opts });
  return toQuote(symbol, r?.stockQuote);
}

/**
 * Candles arrive as [seconds, price] pairs, or full [seconds, o, h, l, c, v]
 * rows. Groww has sent them both under `data.candles` and, lately, straight
 * under `candles`; both are read. Points with a bad price are dropped.
 */
export function toPoints(raw: any): ChartPoint[] {
  const candles = raw?.data?.candles ?? raw?.candles;
  if (!Array.isArray(candles)) return [];
  const out: ChartPoint[] = [];
  for (const c of candles) {
    if (!Array.isArray(c)) continue;
    const time = toMillis(num(c[0]) ?? undefined);
    // Groww's old shape had OHLC; the close is the last price in the row.
    const price = num(c.length > 2 ? c[4] : c[1]);
    if (time !== null && price !== null) out.push({ time, price });
  }
  return out.sort((a, b) => a.time - b.time);
}

export async function getCharts(symbol: string, opts: Signal = {}): Promise<Charts> {
  const r = await request<any>(`${API_V1}/getCandles`, { body: { symbol: encodeSymbol(symbol) }, timeoutMs: 25_000, ...opts });
  return {
    "1D": toPoints(r?.dailyCandles),
    "1W": toPoints(r?.weeklyCandles),
    "1M": toPoints(r?.monthlyCandles),
    "1Y": toPoints(r?.yearlyCandles),
  };
}

const INDEX_NAMES: Record<string, string> = {
  NIFTY: "NIFTY 50",
  BANKNIFTY: "NIFTY BANK",
  FINNIFTY: "NIFTY FIN SERVICE",
  NIFTYMIDSELECT: "NIFTY MIDCAP SELECT",
  SENSEX: "SENSEX",
};

export async function getIndices(opts: Signal = {}): Promise<IndexQuote[]> {
  const r = await request<any>(`${API_V1}/getIndices`, opts);
  const map = r?.data?.exchangeAggRespMap ?? {};
  const entries: [string, any][] = [
    ...Object.entries<any>(map?.NSE?.indexLivePointsMap ?? {}),
    ...Object.entries<any>(map?.BSE?.indexLivePointsMap ?? {}).map(([k, v]): [string, any] => [k === "1" ? "SENSEX" : k, v]),
  ];
  const out: IndexQuote[] = [];
  for (const [id, raw] of entries) {
    const value = num(raw?.value);
    if (value === null) continue;
    out.push({ id, name: INDEX_NAMES[id] ?? id, value, change: num(raw?.dayChange), changePct: num(raw?.dayChangePerc) });
  }
  return out;
}

export function toMover(raw: any): Mover | null {
  const symbol = str(raw?.company?.nseScriptCode);
  const price = num(raw?.stats?.ltp);
  if (!symbol || price === null) return null;
  return {
    symbol,
    name: str(raw?.company?.companyName),
    logoUrl: httpsUrl(raw?.company?.logoUrl),
    price,
    change: num(raw?.stats?.dayChange),
    changePct: num(raw?.stats?.dayChangePerc),
  };
}

const moverList = (raw: any): Mover[] => {
  const items = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
  return items.map(toMover).filter((m: Mover | null): m is Mover => m !== null);
};

/** Large-cap gainers, losers and most traded. */
export async function getMovers(size = 10, opts: Signal = {}): Promise<Movers> {
  const r = await request<any>(`${API_V1}/topmovers`, { body: { size }, ...opts });
  return { gainers: moverList(r?.TOP_GAINERS), losers: moverList(r?.TOP_LOSERS), volume: moverList(r?.TOP_VOLUME) };
}

/** Gainers and losers for large, mid and small caps. */
export async function getMoversByCap(opts: Signal = {}): Promise<MoversByCap> {
  const r = await request<any>(`${API_V1}/getTopMovers`, opts);
  const pick = (cap: string) => ({ gainers: moverList(r?.TOP_GAINERS?.[cap]), losers: moverList(r?.TOP_LOSERS?.[cap]) });
  return { large: pick("LARGECAP"), mid: pick("MIDCAP"), small: pick("SMALLCAP") };
}

export async function getDepth(symbol: string, opts: Signal = {}): Promise<Depth> {
  const r = await request<any>(`${API_V1}/getOrderBook`, { body: { symbol }, ...opts });
  const side = (rows: any) =>
    // Groww sends each side as an object keyed "1" to "5"; accept an array too.
    (Array.isArray(rows) ? rows : rows && typeof rows === "object" ? Object.values(rows) : [])
      .map((x: any) => ({ price: num(x?.price), qty: num(x?.qty ?? x?.quantity) }))
      .filter((x: any): x is { price: number; qty: number } => x.price !== null && x.qty !== null);
  return { buy: side(r?.orderData?.buyBook), sell: side(r?.orderData?.sellBook), time: toMillis(num(r?.orderData?.tsInMillis) ?? undefined) };
}

export async function getMarketCapLeaders(opts: Signal = {}): Promise<MarketCapRow[]> {
  const r = await request<any>(`${API_V1}/getMarketCap`, opts);
  const records = r?.data?.records;
  if (!Array.isArray(records)) return [];
  const out: MarketCapRow[] = [];
  for (const x of records) {
    const symbol = str(x?.nseScriptCode);
    if (!symbol) continue;
    out.push({
      symbol,
      name: str(x?.companyName),
      marketCap: num(x?.marketCap),
      price: num(x?.livePriceDto?.ltp),
      change: num(x?.livePriceDto?.dayChange),
      changePct: num(x?.livePriceDto?.dayChangePerc),
      yearHigh: num(x?.yearlyHighPrice),
    });
  }
  return out;
}

export async function getNews(opts: Signal = {}): Promise<NewsItem[]> {
  const r = await request<any>(`${API_V1}/announcements`, opts);
  const articles = r?.articles ?? r?.data?.articles;
  if (!Array.isArray(articles)) return [];
  const out: NewsItem[] = [];
  for (const a of articles) {
    const title = str(a?.title);
    const url = httpsUrl(a?.url);
    if (!title || !url || title === "[Removed]") continue;
    out.push({ title, url, source: str(a?.source?.name), publishedAt: toMillis(str(a?.publishedAt) ?? undefined), imageUrl: httpsUrl(a?.urlToImage) });
  }
  return out;
}
