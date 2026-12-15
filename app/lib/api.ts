/**
 * The one place the frontend talks to the Foursight backend.
 *
 * Every page and component calls these functions instead of using axios
 * directly. Each function returns plain, typed data, so when the backend
 * changes its data source or response shapes, only the adapters in this
 * file need to change.
 */
import axios, { AxiosError } from "axios";
import { getCookie } from "cookies-next";

import { API_URL } from "./config";
export { API_URL };

/* ─── Types the UI works with ─────────────────────────────────────────── */

export type Quote = {
  symbol: string;
  ltp: number;
  open: number;
  high: number;
  low: number;
  prevClose: number;
  volume: number;
  change: number;
  changePct: number;
  lowerCircuit: number | null;
  upperCircuit: number | null;
  totalBuyQty: number;
  totalSellQty: number;
  time: number | null;
};

/** [unix ms, price] */
export type Point = [number, number];
export type Range = "1D" | "1W" | "1M" | "1Y";
export type Candles = Record<Range, Point[]>;

export type Mover = {
  symbol: string;
  name: string;
  ltp: number;
  change: number;
  changePct: number;
};

export type Movers = { gainers: Mover[]; losers: Mover[]; volume: Mover[] };
export type CapBucket = "large" | "mid" | "small";
export type MoversByCap = {
  gainers: Record<CapBucket, Mover[]>;
  losers: Record<CapBucket, Mover[]>;
};

export type IndexQuote = { name: string; value: number; change: number; changePct: number };

export type MarketCapRow = Mover & { marketCapCr: number | null; high52: number | null; low52: number | null };

export type Holding = { symbol: string; quantity: number; avgPrice: number };
export type Order = { id?: number; symbol: string; quantity: number; price: number; side: "BUY" | "SELL"; time: number | null };
export type Account = {
  holdings: Holding[];
  orders: Order[];
  invested: number;
  cash: number;
};
/** dayChange is per share, from the previous close. */
export type HoldingProfit = { symbol: string; ltp: number; profit: number; profitPerShare: number; dayChange: number; dayChangePct: number };
export type Profit = { overall: number; bySymbol: Record<string, HoldingProfit> };

export type WatchItem = { symbol: string; ltp: number; change: number; changePct: number };

export type DepthLevel = { price: number; qty: number };
export type Depth = { buy: DepthLevel[]; sell: DepthLevel[]; time: number | null };

/* ─── Plumbing ────────────────────────────────────────────────────────── */

export function getToken(): string | undefined {
  return (getCookie("token") as string | undefined) || undefined;
}

/**
 * Headers for a signed-in call. With no token it fails straight away, the way the server
 * would (a 401), without a request: signed-in parts of a page are in its first HTML for both
 * sign-in states (see AuthState), so they can start loading for a signed-out visitor.
 */
function authHeaders(): Record<string, string> {
  const t = getToken();
  if (!t) throw Object.assign(new Error("Not signed in"), { isAxiosError: true, response: { status: 401, data: { message: "Not signed in" } } });
  return { Authorization: "Bearer " + t };
}

async function post<T = any>(path: string, data?: unknown, auth = false): Promise<T> {
  const res = await axios.post(API_URL + path, data, { headers: auth ? authHeaders() : {} });
  return res.data as T;
}

export function statusOf(err: unknown): number | undefined {
  return (err as AxiosError)?.response?.status;
}

const num = (v: unknown, d = 0): number => {
  const n = typeof v === "string" ? parseFloat(v) : (v as number);
  return Number.isFinite(n) ? n : d;
};
const numOrNull = (v: unknown): number | null => {
  const n = typeof v === "string" ? parseFloat(v) : (v as number);
  return Number.isFinite(n) ? n : null;
};

/* ─── Adapters: backend shape → UI types ──────────────────────────────── */

function toMover(item: any): Mover | null {
  if (!item?.company || !item?.stats) return null;
  return {
    symbol: item.company.nseScriptCode,
    name: item.company.companyName ?? item.company.nseScriptCode,
    ltp: num(item.stats.ltp),
    change: num(item.stats.dayChange),
    changePct: num(item.stats.dayChangePerc),
  };
}
const movers = (items: any[] | undefined): Mover[] =>
  (items ?? []).map(toMover).filter((m): m is Mover => !!m && !!m.symbol);

function toPoints(candles: any[] | undefined): Point[] {
  return (candles ?? [])
    .filter((c) => Array.isArray(c) && c.length >= 2)
    // Timestamps come in seconds; leave them alone if they're already milliseconds.
    .map((c) => [num(c[0]) > 1e12 ? num(c[0]) : num(c[0]) * 1000, num(c[1])] as Point);
}

/* ─── Market data ─────────────────────────────────────────────────────── */

export async function getQuote(symbol: string): Promise<Quote> {
  const d = await post("/getStockQuote", { symbol: btoa(symbol) });
  const q = d?.stockQuote ?? {};
  return {
    // A renamed stock answers under the symbol it trades as now (ZOMATO -> ETERNAL).
    symbol: typeof d?.symbol === "string" && d.symbol ? d.symbol : symbol,
    ltp: num(q.ltp),
    open: num(q.open),
    high: num(q.high),
    low: num(q.low),
    prevClose: num(q.close),
    volume: num(q.volume),
    change: num(q.dayChange),
    changePct: num(q.dayChangePerc),
    lowerCircuit: numOrNull(q.lowPriceRange),
    upperCircuit: numOrNull(q.highPriceRange),
    totalBuyQty: num(q.totalBuyQty),
    totalSellQty: num(q.totalSellQty),
    time: numOrNull(q.tsInMillis),
  };
}

export async function getCandles(symbol: string): Promise<Candles> {
  const d = await post("/getCandles", { symbol: btoa(symbol) });
  // The live backend sends { dailyCandles: { candles } }; older responses nest
  // it one level deeper under data. Accept both until the new shape settles.
  const pick = (k: string) => d?.[k]?.candles ?? d?.[k]?.data?.candles;
  return {
    "1D": toPoints(pick("dailyCandles")),
    "1W": toPoints(pick("weeklyCandles")),
    "1M": toPoints(pick("monthlyCandles")),
    "1Y": toPoints(pick("yearlyCandles")),
  };
}

/**
 * One range of a stock's chart as [time ms, close], from the v2 route. Sparklines use
 * this instead of getCandles, which asks the backend for all four ranges at once.
 */
export async function getLine(symbol: string, range: Range): Promise<Point[]> {
  const base = API_URL.replace(/\/api\/v1\/?$/, "/api/v2");
  const res = await fetch(`${base}/market/candles?symbol=${encodeURIComponent(symbol)}&range=${range}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const d = (await res.json()) as { candles?: unknown[] };
  const out: Point[] = [];
  for (const r of d.candles ?? []) {
    if (!Array.isArray(r) || r.length < 5) continue;
    const t = r[0], c = r[4];
    if (typeof t === "number" && Number.isFinite(t) && typeof c === "number" && Number.isFinite(c) && c > 0) out.push([t, c]);
  }
  return out;
}

/** Today's line, or the week's when today has too few points (before the open). */
export async function getDayLine(symbol: string, min = 2): Promise<Point[]> {
  const day = await getLine(symbol, "1D").catch(() => [] as Point[]);
  return day.length >= min ? day : getLine(symbol, "1W");
}

export async function getMovers(size = 10): Promise<Movers> {
  const d = await post("/topmovers", { size });
  return {
    gainers: movers(d?.TOP_GAINERS?.items),
    losers: movers(d?.TOP_LOSERS?.items),
    volume: movers(d?.TOP_VOLUME?.items),
  };
}

/** One announcement a company filed with NSE. */
export type Filing = { id: string; category: string; summary: string | null; time: string; url: string | null; size?: string | null };

/** A filing's PDF through Foursight's server, which NSE's archive lets the site read in parts. */
export function filingFileUrl(url: string) {
  return `${API_URL.replace(/\/api\/v1\/?$/, "/api/v2")}/market/filings/file?url=${encodeURIComponent(url)}`;
}

/**
 * A stock's latest NSE filings, newest first. `available` is false when NSE couldn't be
 * reached; the page then says so quietly.
 */
export async function getFilings(symbol: string, limit = 10): Promise<{ available: boolean; filings: Filing[] }> {
  const base = API_URL.replace(/\/api\/v1\/?$/, "/api/v2");
  const { data } = await axios.get(`${base}/market/filings?symbol=${encodeURIComponent(symbol)}&limit=${limit}`, { timeout: 8000 });
  return { available: !!data?.available, filings: Array.isArray(data?.filings) ? data.filings : [] };
}

/** One quarter of a company's shareholding pattern, as percent of all shares. */
export type ShareholdingQuarter = {
  /** Quarter end, YYYY-MM-DD. */
  date: string;
  promoter: number;
  /** Foreign institutions; null when NSE's breakdown couldn't be read. */
  fii: number | null;
  /** Domestic institutions, mutual funds included. */
  dii: number | null;
  mf: number | null;
  /** Everyone else (all non-promoter shares when there's no breakdown). */
  others: number;
  /** Percent of the promoters' own shares pledged or otherwise encumbered; null when unknown. */
  encumbered?: number | null;
};

/** A stock's latest shareholding pattern and the quarter before, newest first. */
export async function getShareholding(symbol: string): Promise<{ available: boolean; quarters: ShareholdingQuarter[] }> {
  const base = API_URL.replace(/\/api\/v1\/?$/, "/api/v2");
  const { data } = await axios.get(`${base}/market/shareholding?symbol=${encodeURIComponent(symbol)}`, { timeout: 10000 });
  return { available: !!data?.available, quarters: Array.isArray(data?.quarters) ? data.quarters : [] };
}

/** A date ahead on a company's calendar, YYYY-MM-DD. */
export type CompanyEvent = {
  date: string;
  kind: "results" | "dividend" | "split" | "bonus" | "buyback" | "rights" | "meeting" | "other";
  label: string;
};

/** What NSE says about a company: its sector, index, F&O lot and per-share figures. */
export type Company = {
  available: boolean;
  industry: string | null;
  index: string | null;
  /** F&O lot size; null when the stock isn't in F&O. */
  lotSize: number | null;
  /** Shares outstanding. */
  shares: number | null;
  /** Earnings per share over the last four quarters, in rupees. */
  ttmEps: number | null;
  /** Dividends per share with an ex-date in the past year, in rupees. */
  dividendsPastYear: number | null;
  /** Dates ahead, soonest first. */
  upcoming: CompanyEvent[];
};

const strOrNull = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

/** A stock's company data. `available` is false when NSE couldn't be reached. */
export async function getCompany(symbol: string): Promise<Company> {
  const base = API_URL.replace(/\/api\/v1\/?$/, "/api/v2");
  const { data } = await axios.get(`${base}/market/company?symbol=${encodeURIComponent(symbol)}`, { timeout: 8000 });
  return {
    available: !!data?.available,
    industry: strOrNull(data?.industry),
    index: strOrNull(data?.index),
    lotSize: numOrNull(data?.lotSize),
    shares: numOrNull(data?.shares),
    ttmEps: numOrNull(data?.ttmEps),
    dividendsPastYear: numOrNull(data?.dividendsPastYear),
    upcoming: Array.isArray(data?.upcoming) ? data.upcoming.filter((e: any) => typeof e?.date === "string") : [],
  };
}

/** One quarter's results, ₹ crore for revenue and profit (profit may be negative). */
export type FinancialQuarter = { end: string; revenue: number | null; profit: number | null; eps: number | null };

/** A dividend, split, bonus or the like. `exDate` may be ahead. */
export type CorporateAction = {
  exDate: string;
  kind: "dividend" | "split" | "bonus" | "buyback" | "rights" | "other";
  label: string;
  /** ₹ per share, when there is one. */
  amount: number | null;
};

export type Financials = {
  available: boolean;
  basis: "consolidated" | "standalone" | null;
  /** Newest first, up to five. */
  quarters: FinancialQuarter[];
  /** Newest first, up to ten. */
  actions: CorporateAction[];
};

/** A stock's recent quarterly results and corporate actions. */
export async function getFinancials(symbol: string): Promise<Financials> {
  const base = API_URL.replace(/\/api\/v1\/?$/, "/api/v2");
  const { data } = await axios.get(`${base}/market/financials?symbol=${encodeURIComponent(symbol)}`, { timeout: 10000 });
  const basis = data?.basis === "consolidated" || data?.basis === "standalone" ? data.basis : null;
  return {
    available: !!data?.available,
    basis,
    quarters: Array.isArray(data?.quarters)
      ? data.quarters
          .filter((q: any) => typeof q?.end === "string")
          .map((q: any) => ({ end: q.end, revenue: numOrNull(q.revenue), profit: numOrNull(q.profit), eps: numOrNull(q.eps) }))
      : [],
    actions: Array.isArray(data?.actions)
      ? data.actions
          .filter((a: any) => typeof a?.exDate === "string" && typeof a?.label === "string")
          .map((a: any) => ({ exDate: a.exDate, kind: a.kind ?? "other", label: a.label, amount: numOrNull(a.amount) }))
      : [],
  };
}

const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v);

/** Live price and day change for several stocks in one call, keyed by symbol. Unpriced ones are left out. */
export async function getQuotes(symbols: string[]): Promise<Record<string, WatchItem>> {
  if (!symbols.length) return {};
  const base = API_URL.replace(/\/api\/v1\/?$/, "/api/v2");
  const { data } = await axios.get(`${base}/market/quotes?symbols=${symbols.map(encodeURIComponent).join(",")}`, { timeout: 8000 });
  const out: Record<string, WatchItem> = {};
  for (const [symbol, q] of Object.entries((data?.quotes ?? {}) as Record<string, any>)) {
    const ltp = num(q?.price);
    if (ltp > 0) out[symbol] = { symbol, ltp, change: num(q?.change), changePct: num(q?.changePct) };
  }
  return out;
}

/** Companies like this one, from its sector index or NSE industry, biggest first. */
export type Peers = { available: boolean; group: string | null; peers: { symbol: string; name: string }[] };

export async function getPeers(symbol: string): Promise<Peers> {
  const base = API_URL.replace(/\/api\/v1\/?$/, "/api/v2");
  const { data } = await axios.get(`${base}/market/peers?symbol=${encodeURIComponent(symbol)}`, { timeout: 8000 });
  return {
    available: !!data?.available,
    group: strOrNull(data?.group),
    peers: Array.isArray(data?.peers)
      ? data.peers
          .filter((p: any) => typeof p?.symbol === "string" && p.symbol)
          .map((p: any) => ({ symbol: p.symbol, name: typeof p.name === "string" && p.name ? p.name : p.symbol }))
      : [],
  };
}

/** The latest session's delivery: shares delivered out of shares traded. */
export type Delivery = { date: string; percent: number; delivered: number; traded: number };

/** `delivery` is null when the stock didn't trade that session. */
export async function getDelivery(symbol: string): Promise<{ available: boolean; delivery: Delivery | null }> {
  const base = API_URL.replace(/\/api\/v1\/?$/, "/api/v2");
  const { data } = await axios.get(`${base}/market/delivery?symbol=${encodeURIComponent(symbol)}`, { timeout: 8000 });
  const d = data?.delivery;
  const percent = numOrNull(d?.percent);
  return {
    available: !!data?.available,
    delivery: d && isDay(d.date) && percent !== null ? { date: d.date, percent, delivered: num(d.delivered), traded: num(d.traded) } : null,
  };
}

/** A trade or pledge by a company insider, as disclosed to NSE. */
export type InsiderTrade = {
  date: string;
  name: string;
  /** "Promoters", "Director" and the like. */
  category: string | null;
  action: "buy" | "sell" | "pledge" | "revoke" | "other";
  /** "Market Sale", "ESOP" and the like. */
  mode: string | null;
  shares: number;
  /** ₹, when disclosed. */
  value: number | null;
  /** Percent of the company held after the trade. */
  holdingAfter: number | null;
};

const INSIDER_ACTIONS = ["buy", "sell", "pledge", "revoke", "other"];

/** A stock's latest insider trades, newest first, up to ten. */
export async function getInsiderTrades(symbol: string): Promise<{ available: boolean; trades: InsiderTrade[] }> {
  const base = API_URL.replace(/\/api\/v1\/?$/, "/api/v2");
  const { data } = await axios.get(`${base}/market/insider?symbol=${encodeURIComponent(symbol)}`, { timeout: 10000 });
  return {
    available: !!data?.available,
    trades: Array.isArray(data?.trades)
      ? data.trades
          .filter((t: any) => isDay(t?.date) && typeof t?.name === "string" && t.name.trim())
          .map((t: any) => ({
            date: t.date,
            name: t.name.trim(),
            category: strOrNull(t.category),
            action: INSIDER_ACTIONS.includes(t.action) ? t.action : "other",
            mode: strOrNull(t.mode),
            shares: num(t.shares),
            value: numOrNull(t.value),
            holdingAfter: numOrNull(t.holdingAfter),
          }))
      : [],
  };
}

/** A bulk or block deal: one client buying or selling a large lot in a session. */
export type Deal = {
  kind: "bulk" | "block";
  side: "buy" | "sell";
  client: string;
  shares: number;
  /** ₹, the average price. */
  price: number;
};

/** The latest session's bulk and block deals in a stock, biggest first. NSE gives only that session. */
export async function getDeals(symbol: string): Promise<{ available: boolean; date: string | null; deals: Deal[] }> {
  const base = API_URL.replace(/\/api\/v1\/?$/, "/api/v2");
  const { data } = await axios.get(`${base}/market/deals?symbol=${encodeURIComponent(symbol)}`, { timeout: 10000 });
  return {
    available: !!data?.available,
    date: isDay(data?.date) ? data.date : null,
    deals: Array.isArray(data?.deals)
      ? data.deals
          .filter((d: any) => (d?.kind === "bulk" || d?.kind === "block") && (d?.side === "buy" || d?.side === "sell") && typeof d?.client === "string" && d.client.trim())
          .map((d: any) => ({ kind: d.kind, side: d.side, client: d.client.trim(), shares: num(d.shares), price: num(d.price) }))
      : [],
  };
}

export async function getMoversByCap(): Promise<MoversByCap> {
  const d = await post("/getTopMovers");
  const bucket = (g: any) => ({
    large: movers(g?.LARGECAP?.items),
    mid: movers(g?.MIDCAP?.items),
    small: movers(g?.SMALLCAP?.items),
  });
  return { gainers: bucket(d?.TOP_GAINERS), losers: bucket(d?.TOP_LOSERS) };
}

export async function getIndices(): Promise<IndexQuote[]> {
  const d = await post("/getIndices");
  const map = d?.data?.exchangeAggRespMap;
  const pick = (name: string, v: any): IndexQuote | null =>
    v ? { name, value: num(v.value), change: num(v.dayChange), changePct: num(v.dayChangePerc) } : null;
  return [
    pick("Nifty 50", map?.NSE?.indexLivePointsMap?.NIFTY),
    pick("Sensex", map?.BSE?.indexLivePointsMap?.["1"]),
    pick("Bank Nifty", map?.NSE?.indexLivePointsMap?.BANKNIFTY),
    pick("Fin Nifty", map?.NSE?.indexLivePointsMap?.FINNIFTY),
    pick("Midcap Select", map?.NSE?.indexLivePointsMap?.NIFTYMIDSELECT),
  ].filter((x): x is IndexQuote => !!x);
}

export async function getMarketCapLeaders(): Promise<MarketCapRow[]> {
  const d = await post("/getMarketCap");
  return (d?.data?.records ?? [])
    .filter((r: any) => r?.nseScriptCode)
    .map((r: any) => ({
      symbol: r.nseScriptCode,
      name: r.companyName ?? r.nseScriptCode,
      ltp: num(r.livePriceDto?.ltp),
      change: num(r.livePriceDto?.dayChange),
      changePct: num(r.livePriceDto?.dayChangePerc),
      marketCapCr: r.marketCap ? num(r.marketCap) / 1e7 : null,
      high52: numOrNull(r.yearlyHighPrice),
      low52: numOrNull(r.yearlyLowPrice),
    }));
}

export async function getDepth(symbol: string): Promise<Depth> {
  const d = await post("/getOrderBook", { symbol });
  const book = d?.orderData ?? {};
  // buyBook and sellBook arrive as arrays or as objects keyed "0".."4".
  const lv = (arr: any) =>
    Object.values(arr ?? {})
      .map((x: any) => ({ price: num(x?.price), qty: num(x?.qty ?? x?.quantity) }))
      .filter((x) => x.price > 0);
  return { buy: lv(book.buyBook), sell: lv(book.sellBook), time: numOrNull(book.tsInMillis) };
}

/* ─── Account ─────────────────────────────────────────────────────────── */

/**
 * Cash, holdings and the newest `orderLimit` orders. Pass only as many orders
 * as the page shows (0 for none): each one is a database read.
 */
export function getAccount(orderLimit: number): Promise<Account> {
  // Two parts of one page asking at once (the stock page's position and its order ticket)
  // share one request, since each is a database read.
  const live = accountInFlight.get(orderLimit);
  if (live) return live;
  const req = fetchAccount(orderLimit).finally(() => accountInFlight.delete(orderLimit));
  accountInFlight.set(orderLimit, req);
  return req;
}
const accountInFlight = new Map<number, Promise<Account>>();

/** Fired after an order fills, so anything showing holdings can read them again. */
export const ACCOUNT_CHANGED = "fs:account-changed";

async function fetchAccount(orderLimit: number): Promise<Account> {
  const d = await post("/auth/getAccountDetails", { orderLimit }, true);
  return {
    holdings: (d?.scrips ?? [])
      .filter((s: any) => s?.scrip)
      .map((s: any) => ({ symbol: s.scrip, quantity: num(s.quantity), avgPrice: num(s.buyPrice) })),
    orders: (d?.orderBook ?? [])
      .filter((o: any) => o?.scrip)
      .map((o: any) => ({
        symbol: o.scrip,
        quantity: num(o.quantity),
        price: num(o.price),
        side: o.type === "SELL" ? "SELL" : "BUY",
        time: o.time ? new Date(o.time).getTime() : null,
      }))
      .reverse(),
    invested: num(d?.spentCash),
    cash: num(d?.remainingCash),
  };
}

export type OrderPage = { orders: Order[]; nextBefore: number | null };

/** One page of order history, newest first. Pass the last page's nextBefore for older orders. */
export async function getOrders(before?: number, limit = 50): Promise<OrderPage> {
  const base = API_URL.replace(/\/api\/v1\/?$/, "/api/v2");
  const res = await axios.get(base + "/me/orders", {
    params: { limit, ...(before ? { before } : {}) },
    headers: authHeaders(),
  });
  const d = res.data ?? {};
  return {
    orders: (d.orders ?? [])
      .filter((o: any) => o?.symbol)
      .map((o: any) => ({
        id: numOrNull(o.id) ?? undefined,
        symbol: o.symbol,
        quantity: num(o.quantity),
        price: num(o.pricePaise) / 100,
        side: o.side === "SELL" ? "SELL" : "BUY",
        time: o.executedAt ? new Date(o.executedAt).getTime() : null,
      })),
    nextBefore: numOrNull(d.nextBefore),
  };
}

export async function getProfit(): Promise<Profit> {
  const d = await post("/transaction/getAccountProfit", undefined, true);
  const bySymbol: Record<string, HoldingProfit> = {};
  for (const p of d?.profitArray ?? []) {
    if (!p?.scrip) continue;
    bySymbol[p.scrip] = {
      symbol: p.scrip,
      ltp: num(p.ltp),
      profit: num(p.profit),
      profitPerShare: num(p.profitPerShare),
      dayChange: num(p.dayChange),
      dayChangePct: num(p.dayChangePerc),
    };
  }
  return { overall: num(d?.overallProfit), bySymbol };
}

export async function getWatchlist(): Promise<WatchItem[]> {
  const d = await post("/getWatchList", undefined, true);
  return Object.values(d ?? {})
    .filter((w: any) => w?.symbol)
    .map((w: any) => ({ symbol: w.symbol, ltp: num(w.ltp), change: num(w.dayChange), changePct: num(w.dayChangePerc) }));
}

export async function addToWatchlist(symbol: string): Promise<void> {
  await post("/transaction/addWatchlist", { scrip: symbol }, true);
}

export async function removeFromWatchlist(symbol: string): Promise<void> {
  await post("/transaction/removeWatchList", { scrip: symbol }, true);
}

export type OrderResult = "ok" | "queued" | "insufficient" | "signedOut" | "error";

/** Largest order the backend accepts, in whole shares. */
export const MAX_ORDER_QUANTITY = 100_000;

/**
 * The backend answers 401 both when the account can't cover the order
 * ("Insufficient Funds" / "Insufficient stocks!") and when the sign-in has
 * expired, so the message tells the two apart.
 */
export async function placeOrder(side: "BUY" | "SELL", symbol: string, quantity: number): Promise<OrderResult> {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_ORDER_QUANTITY) return "error";
  try {
    const res = await axios.post(
      API_URL + (side === "BUY" ? "/transaction/buyScrip" : "/transaction/sellScrip"),
      { scrip: symbol, quantity },
      { headers: authHeaders() }
    );
    // 202: the market's closed and the server keeps the order for the next open.
    return res.status === 202 ? "queued" : "ok";
  } catch (err) {
    if (statusOf(err) !== 401) return "error";
    const msg = String((err as AxiosError<{ message?: string }>)?.response?.data?.message ?? "");
    return /insufficient/i.test(msg) ? "insufficient" : "signedOut";
  }
}

/** An after-market order: placed while the market was closed, filled at the next open. */
export type PendingOrder = {
  id: number;
  symbol: string;
  side: "BUY" | "SELL";
  quantity: number;
  status: "queued" | "filled" | "cancelled" | "rejected";
  reason: string | null;
  price: number | null;
  createdAt: number;
  doneAt: number | null;
};

const v2 = () => API_URL.replace(/\/api\/v1\/?$/, "/api/v2");

/** Waiting orders and the latest finished ones, newest first. Empty where the server has none. */
export async function getPending(): Promise<PendingOrder[]> {
  try {
    const res = await axios.get(v2() + "/me/pending", { headers: authHeaders() });
    return (res.data?.orders ?? []).map((o: any) => ({
      id: o.id,
      symbol: o.symbol,
      side: o.side,
      quantity: o.quantity,
      status: o.status,
      reason: o.reason ?? null,
      price: o.pricePaise != null ? o.pricePaise / 100 : null,
      createdAt: Date.parse(o.createdAt),
      doneAt: o.doneAt ? Date.parse(o.doneAt) : null,
    }));
  } catch (err) {
    // A server without after-market orders answers 404: nothing waiting.
    if (statusOf(err) === 404) return [];
    throw err;
  }
}

/** Whether the server holds orders placed while NSE is closed for the next open. False when it can't say. */
export async function ordersWaitForOpen(): Promise<boolean> {
  try {
    const res = await axios.get(v2() + "/me/pending", { headers: authHeaders() });
    return res.data?.queueing === true;
  } catch {
    return false;
  }
}

/** Cancels a waiting order. False when it had already filled or been cancelled. */
export async function cancelPending(id: number): Promise<boolean> {
  try {
    await axios.delete(v2() + `/me/pending/${id}`, { headers: authHeaders() });
    return true;
  } catch (err) {
    if (statusOf(err) === 404) return false;
    throw err;
  }
}

/* ─── Auth ────────────────────────────────────────────────────────────── */

/** Pass the already-hashed password, as the login page does today. */
export async function login(username: string, hashedPassword: string, turnstileToken?: string) {
  return axios.post(API_URL + "/login", { username, password: hashedPassword, turnstileToken });
}

/** Body: { username, email, password } with the password already hashed. */
export async function register(body: Record<string, string>) {
  return axios.post(API_URL + "/register", body);
}

export const googleAuthURL = () => API_URL + "/auth/oauth/google";

/* ─── Email codes ─────────────────────────────────────────────────────── */

export type CodePurpose = "signin" | "signup";
export type CodeSent = { challenge: string; resendAfter: number; expiresIn: number };
export type SignedIn = Session & { newAccount: boolean; existing?: boolean };
export type CodeAccount = { username: string; displayName: string };
/** What a right code leads to: signed in, a pick between accounts on the email, or a username to pick. */
export type CodeResult =
  | ({ next?: undefined } & SignedIn)
  | { next: "choose"; ticket: string; accounts: CodeAccount[]; existing?: boolean }
  | { next: "username"; ticket: string; message?: string };

const codeBase = () => API_URL.replace(/\/api\/v1\/?$/, "/api/v2") + "/auth/code";

/** Emails a six-digit code. Sign-up also sends the username it wants. */
export async function startEmailCode(body: { email: string; purpose: CodePurpose; username?: string; turnstileToken?: string }): Promise<CodeSent> {
  const { data } = await axios.post(codeBase() + "/start", body, { timeout: 15000 });
  return data;
}

export async function verifyEmailCode(challenge: string, code: string): Promise<CodeResult> {
  const { data } = await axios.post(codeBase() + "/verify", { challenge, code }, { timeout: 15000 });
  return data;
}

/** After a code, signs in to one of the accounts on that email. */
export async function chooseCodeAccount(ticket: string, username: string): Promise<SignedIn> {
  const { data } = await axios.post(codeBase() + "/choose", { ticket, username }, { timeout: 15000 });
  return data;
}

/** After a code for an email with no account, makes the account with this username. */
export async function finishCodeSignUp(ticket: string, username: string): Promise<SignedIn> {
  const { data } = await axios.post(codeBase() + "/finish", { ticket, username }, { timeout: 15000 });
  return data;
}

/** Why a code or a send was refused, from the server's answer. */
export function codeError(err: unknown): { status?: number; reason?: string; suggestion?: string; field?: string; triesLeft?: number; message?: string } {
  const res = (err as AxiosError<any>)?.response;
  return { status: res?.status, ...(res?.data ?? {}) };
}


export type Session = { token: string; clientID: string; username: string; email?: string };

/** Client ID and a fresh signed nonce for Google's sign-in library (FedCM). */
export async function googleFedcmConfig(): Promise<{ clientId: string; nonce: string }> {
  const { data } = await axios.get(API_URL + "/auth/oauth/google/fedcm", { timeout: 5000 });
  return data;
}

/** Trades Google's ID token for a Foursight session. newAccount is true when this sign-in made the account. */
export async function googleIdTokenSignIn(credential: string, nonce: string): Promise<Session & { newAccount?: boolean }> {
  const { data } = await axios.post(API_URL + "/auth/oauth/google/idtoken", { credential, nonce });
  return data;
}

/* ─── Profile ─────────────────────────────────────────────────────────── */

export type Profile = {
  displayName: string;
  handle: string;
  /** Only ever sent to the person themselves. */
  email: string;
  avatar: "photo" | "initials";
  photoUrl: string | null;
  /** The pattern they chose (0–9); null or missing means the one their handle gives. */
  pattern?: number | null;
  signIn: { password: boolean; google: boolean };
  /** True once the account has proved its email (a code, or Google). */
  emailVerified?: boolean;
  hideFromLeaderboards: boolean;
  /** ISO time from which the handle can change again; null when it can now. */
  handleChangeableFrom: string | null;
};

export type ProfilePatch = Partial<Pick<Profile, "displayName" | "handle" | "avatar" | "hideFromLeaderboards">> & { pattern?: number };

/** The server's own message for a failed request, or the fallback. */
export function errorMessage(err: unknown, fallback: string): string {
  const m = (err as AxiosError<{ message?: string }>)?.response?.data?.message;
  return typeof m === "string" && m ? m : fallback;
}

/** The signed-in person's profile. Null when the server has no profiles yet. */
export async function getProfile(): Promise<Profile | null> {
  try {
    const { data } = await axios.get(v2() + "/me/profile", { headers: authHeaders() });
    return data;
  } catch (err) {
    if (statusOf(err) === 404) return null;
    throw err;
  }
}

/** Whether this account gets product update emails. */
export async function getEmailPrefs(): Promise<{ productUpdates: boolean }> {
  const { data } = await axios.get(v2() + "/me/email", { headers: authHeaders() });
  return data;
}

export async function setEmailPrefs(productUpdates: boolean): Promise<{ productUpdates: boolean }> {
  const { data } = await axios.put(v2() + "/me/email", { productUpdates }, { headers: authHeaders() });
  return data;
}

/** The unsubscribe link in an email: no sign-in, the link's own signature says which account. */
export type EmailLink = { u: string; t: string };

export async function emailLinkStatus(link: EmailLink): Promise<{ productUpdates: boolean }> {
  const { data } = await axios.get(v2() + "/email/status", { params: link });
  return data;
}

export async function emailLinkSet(link: EmailLink, productUpdates: boolean): Promise<{ productUpdates: boolean }> {
  const path = productUpdates ? "/email/resubscribe" : "/email/unsubscribe";
  const { data } = await axios.post(v2() + path, null, { params: link });
  return data;
}

export async function updateProfile(patch: ProfilePatch): Promise<Profile> {
  const { data } = await axios.put(v2() + "/me/profile", patch, { headers: authHeaders() });
  return data;
}

/** Emails the signed-in person a code for changing their password. */
export async function sendPasswordCode(): Promise<CodeSent & { email: string }> {
  const { data } = await axios.post(v2() + "/me/password/code", {}, { headers: authHeaders(), timeout: 15000 });
  return data;
}

/** Sets a new password with the emailed code. Pass the hashed password, as sign-up does. */
export async function changePassword(challenge: string, code: string, hashedPassword: string): Promise<Profile> {
  const { data } = await axios.post(v2() + "/me/password/change", { challenge, code, password: hashedPassword }, { headers: authHeaders() });
  return data;
}

/** Adds a password to an account that signs in only with Google. Pass the hashed password, as sign-up does. */
export async function addPassword(hashedPassword: string): Promise<Profile> {
  const { data } = await axios.post(v2() + "/me/password", { password: hashedPassword }, { headers: authHeaders() });
  return data;
}

/** Links a Google account (from the browser's account chooser) to this account. */
export async function linkGoogle(credential: string, nonce: string): Promise<Profile> {
  const { data } = await axios.post(v2() + "/me/google", { credential, nonce }, { headers: authHeaders() });
  return data;
}

/* ─── Apps, API keys and the leaderboard ──────────────────────────────── */

export type Scope = "read" | "trade";

/** An app signing in over MCP, as the approval page shows it. */
export type ConnectRequest = {
  app: { name: string; domain: string | null; verified: boolean; uri: string | null };
  redirectHost: string;
  localApp: boolean;
  scopes: Scope[];
  decided: boolean;
  expiresAt: string;
};

/** The app asking to connect. Null when the request has expired or never existed. */
export async function getConnectRequest(handle: string): Promise<ConnectRequest | null> {
  try {
    const { data } = await axios.get(v2() + `/oauth/requests/${encodeURIComponent(handle)}`);
    return data;
  } catch (err) {
    if (statusOf(err) === 404) return null;
    throw err;
  }
}

/** Approves or denies an app. Returns where to send the browser next. */
export async function answerConnectRequest(handle: string, decision: "approve" | "deny", scopes: Scope[]): Promise<string> {
  const { data } = await axios.post(v2() + `/oauth/requests/${encodeURIComponent(handle)}`, { decision, scopes }, { headers: authHeaders() });
  return data.next;
}

/** "autopilot" places orders straight away; "confirm" asks you in the app's own chat first. */
export type AppTrades = "autopilot" | "confirm";
export type ConnectedApp = {
  id: string;
  name: string;
  domain: string | null;
  scopes: Scope[];
  /** Missing until the server has the setting. */
  trades?: AppTrades;
  connectedAt: string;
  expiresAt: string | null;
};
export type ApiKey = { id: number; name: string; prefix: string; scopes: Scope[]; createdAt: string; lastUsedAt: string | null };
export type Connections = { apps: ConnectedApp[]; keys: ApiKey[]; limits: { keys: number; apiOrdersPerDay: number } };

export async function getConnections(): Promise<Connections> {
  const { data } = await axios.get(v2() + "/me/connections", { headers: authHeaders() });
  return data;
}

export async function disconnectApp(id: string): Promise<void> {
  await axios.delete(v2() + `/me/connections/apps/${encodeURIComponent(id)}`, { headers: authHeaders() });
}

export async function setAppTrades(id: string, trades: AppTrades): Promise<void> {
  await axios.put(v2() + `/me/connections/apps/${encodeURIComponent(id)}/trades`, { trades }, { headers: authHeaders() });
}

/** Makes a key. The key itself comes back only this once. */
export async function createApiKey(name: string, scope: Scope): Promise<ApiKey & { key: string }> {
  const { data } = await axios.post(v2() + "/me/keys", { name, scope }, { headers: authHeaders() });
  return data;
}

export async function revokeApiKey(id: number): Promise<void> {
  await axios.delete(v2() + `/me/keys/${id}`, { headers: authHeaders() });
}

export type LeaderPeriod = "week" | "month";
export type LeaderRow = { rank: number; handle: string; name: string; returnPct: number; pnlPaise: number; trades: number; pattern?: number | null };
export type Leaderboard =
  | { ready: false; rows: []; count: 0 }
  | { ready: true; span: LeaderPeriod; period: string; startedAt: string; computedAt: string; count: number; medianPct: number | null; rows: LeaderRow[] };

export async function getLeaderboard(period: LeaderPeriod): Promise<Leaderboard> {
  const { data } = await axios.get(v2() + `/leaderboard?period=${period}`);
  return data;
}

export type MyRank = { ready: boolean; row: LeaderRow | null; reason?: "hidden" | "no_trades" | null; count?: number };

export async function getMyRank(period: LeaderPeriod): Promise<MyRank> {
  const { data } = await axios.get(v2() + `/me/leaderboard?period=${period}`, { headers: authHeaders() });
  return data;
}

/** One stock on the market map: market cap in ₹ crore, price in ₹, today's change in %. */
export type MapStock = { symbol: string; name: string; cap: number; price: number; changePct: number };
/** A sector on the market map, biggest first, with its market-cap weighted change. */
export type MapSector = { name: string; cap: number; changePct: number; stocks: MapStock[] };
export type MapUniverse = "50" | "100" | "500";
export type MarketMap = { available: boolean; changePct: number | null; sectors: MapSector[] };

/** Today's market map for a Nifty index. `available` is false when prices couldn't be read. */
export async function getMarketMap(universe: MapUniverse): Promise<MarketMap> {
  const base = API_URL.replace(/\/api\/v1\/?$/, "/api/v2");
  const { data } = await axios.get(`${base}/market/map?universe=${universe}`, { timeout: 12000 });
  const sectors: MapSector[] = (Array.isArray(data?.sectors) ? data.sectors : [])
    .map((s: any) => ({
      name: typeof s?.name === "string" ? s.name : "Other",
      cap: num(s?.cap),
      changePct: num(s?.changePct),
      stocks: (Array.isArray(s?.stocks) ? s.stocks : [])
        .filter((x: any) => typeof x?.symbol === "string" && x.symbol && num(x?.cap) > 0)
        .map((x: any) => ({ symbol: x.symbol, name: typeof x.name === "string" && x.name ? x.name : x.symbol, cap: num(x.cap), price: num(x.price), changePct: num(x.changePct) })),
    }))
    .filter((s: MapSector) => s.stocks.length > 0);
  return { available: !!data?.available && sectors.length > 0, changePct: numOrNull(data?.changePct), sectors };
}
