/**
 * The read-only tools Foursight's MCP server offers. Each answers with JSON
 * (structuredContent) and the same data as text, so any MCP client can read it.
 */
import { marketStatus, nextOpen } from "../market-hours";
import { absolute } from "../site";
import {
  CAPS,
  MOVER_KINDS,
  RANGES,
  MarketError,
  candles,
  cleanSymbol,
  companyData,
  filings,
  indexCandles,
  indexInfo,
  indexLevels,
  listing,
  marketMap,
  movers,
  quote,
  quotes,
  searchListings,
  shareholding,
  type Candle,
  type CompanyRoute,
  type Range,
} from "./market";

type Json = Record<string, unknown>;

export type Tool = {
  name: string;
  title: string;
  description: string;
  inputSchema: Json;
  run: (args: Json) => Promise<unknown>;
};

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };

const str = (v: unknown, name: string): string => {
  if (typeof v !== "string" || !v.trim()) throw new MarketError(`${name} is required.`);
  return v.trim();
};
const intIn = (v: unknown, lo: number, hi: number, d: number): number => {
  if (v === undefined || v === null) return d;
  const n = Number(v);
  if (!Number.isInteger(n) || n < lo || n > hi) throw new MarketError(`Use a whole number from ${lo} to ${hi}.`);
  return n;
};
const oneOf = <T extends string>(v: unknown, options: readonly T[], d: T, name: string): T => {
  if (v === undefined || v === null) return d;
  const s = String(v);
  const hit = options.find((o) => o.toLowerCase() === s.toLowerCase());
  if (!hit) throw new MarketError(`${name} must be one of ${options.join(", ")}.`);
  return hit;
};

function knownSymbol(raw: unknown): string {
  const symbol = cleanSymbol(str(raw, "symbol"));
  if (!listing(symbol)) {
    const guess = searchListings(symbol, 3).filter((h) => h.kind === "stock");
    const hint = guess.length ? ` Did you mean ${guess.map((g) => (g.kind === "stock" ? g.symbol : "")).join(", ")}?` : " Use search_stocks to find it.";
    throw new MarketError(`${symbol} isn't an NSE symbol Foursight lists.${hint}`);
  }
  return symbol;
}

/** Keeps a long series to at most `max` rows, always including the last one. */
function thin(rows: Candle[], max = 120): Candle[] {
  if (rows.length <= max) return rows;
  const step = rows.length / max;
  const out: Candle[] = [];
  for (let i = 0; i < max - 1; i++) out.push(rows[Math.floor(i * step)]);
  out.push(rows[rows.length - 1]);
  return out;
}

function summary(rows: Candle[]) {
  if (!rows.length) return null;
  const first = rows[0].open, last = rows[rows.length - 1].close;
  return {
    from: rows[0].time,
    to: rows[rows.length - 1].time,
    open: first,
    close: last,
    high: Math.max(...rows.map((r) => r.high)),
    low: Math.min(...rows.map((r) => r.low)),
    changePct: first ? Number((((last - first) / first) * 100).toFixed(2)) : null,
  };
}

const stockUrl = (s: string) => absolute(`/stocks/${encodeURIComponent(s)}`);

/** Company data passed on from the backend, in the same words as the account MCP server's tools. */
const COMPANY_TOOLS: [name: string, title: string, route: CompanyRoute, description: string][] = [
  ["get_key_stats", "Get key stats", "company", "A company's NSE industry, biggest broad index (Nifty 50, Next 50, Midcap 150, Smallcap 250), F&O lot size, shares outstanding, earnings per share over the last four quarters (ttmEps, ₹, from its results filings), dividends per share with an ex-date in the past year (₹) and dates ahead (results, board meetings, ex-dates). Market cap is shares times price; P/E is price over ttmEps. Fields NSE couldn't give are null. available is false when NSE couldn't be reached."],
  ["get_results", "Get quarterly results", "financials", "A company's last five quarters from its results filings on NSE: revenue and profit in ₹ crore (a bank's revenue is interest earned) and basic EPS in ₹, consolidated when it files that way (basis), plus its latest dividends, splits, bonuses and buybacks with ex-dates (amount is ₹ per share for dividends). available is false when NSE couldn't be reached."],
  ["get_peers", "Get peers", "peers", "Up to six companies like this one, biggest first, from the smallest NSE sector index it is in or else its NSE industry (group). Names and symbols only; use get_quotes for prices. available is false when NSE couldn't be reached."],
  ["get_delivery", "Get delivery", "delivery", "The latest session's delivery for a stock from NSE's daily bhavcopy: percent of traded shares delivered, shares delivered and shares traded, and the session date. delivery is null when the stock didn't trade that session. available is false when NSE couldn't be reached."],
  ["get_insider_trades", "Get insider trades", "insider", "Recent trades by a company's promoters, directors and officers from their SEBI insider trading disclosures on NSE, newest first, equity shares only: who, their category, buy, sell, pledge or revoke, shares, value in ₹ and holding after (percent of the company) when filed. available is false when NSE couldn't be reached."],
  ["get_large_deals", "Get bulk and block deals", "deals", "Bulk and block deals in a stock on the latest session NSE reports (date): who bought or sold, shares and average price in ₹, biggest first. NSE gives no per-stock history, so this is usually empty. available is false when NSE couldn't be reached."],
];

const companyTool = ([name, title, route, description]: (typeof COMPANY_TOOLS)[number]): Tool => ({
  name,
  title,
  description,
  inputSchema: {
    type: "object",
    properties: { symbol: { type: "string", description: "NSE symbol, such as RELIANCE or HDFCBANK." } },
    required: ["symbol"],
    additionalProperties: false,
  },
  run: async (a) => {
    const symbol = knownSymbol(a.symbol);
    return { symbol, ...(await companyData(route, symbol)), url: stockUrl(symbol) };
  },
});

export const TOOLS: Tool[] = [
  {
    name: "search_stocks",
    title: "Search NSE stocks",
    description:
      "Find NSE-listed stocks and Indian market indices by company name or symbol. Use it to get the right NSE symbol before asking for a quote.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Company name or symbol, such as \"tata motors\" or \"INFY\"." },
        limit: { type: "integer", minimum: 1, maximum: 25, default: 10 },
      },
      required: ["query"],
      additionalProperties: false,
    },
    run: async (a) => ({ results: searchListings(str(a.query, "query"), intIn(a.limit, 1, 25, 10), absolute("")) }),
  },
  {
    name: "get_quote",
    title: "Get a stock quote",
    description:
      "Live NSE price of one stock in rupees: last price, day change, open, high, low, previous close, volume and circuit limits. Outside market hours this is the last traded price.",
    inputSchema: {
      type: "object",
      properties: { symbol: { type: "string", description: "NSE symbol, such as RELIANCE or HDFCBANK." } },
      required: ["symbol"],
      additionalProperties: false,
    },
    run: async (a) => {
      const symbol = knownSymbol(a.symbol);
      const q = await quote(symbol);
      return { ...q, name: listing(symbol)!.name, currency: "INR", exchange: "NSE", url: stockUrl(symbol), market: marketStatus().label };
    },
  },
  {
    name: "get_quotes",
    title: "Get several stock quotes",
    description: "Live NSE prices for up to 20 stocks at once, in rupees.",
    inputSchema: {
      type: "object",
      properties: {
        symbols: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 20, description: "NSE symbols." },
      },
      required: ["symbols"],
      additionalProperties: false,
    },
    run: async (a) => {
      if (!Array.isArray(a.symbols) || a.symbols.length < 1 || a.symbols.length > 20) {
        throw new MarketError("symbols must be a list of 1 to 20 NSE symbols.");
      }
      const list = [...new Set(a.symbols.map(knownSymbol))];
      const r = await quotes(list);
      return { currency: "INR", exchange: "NSE", market: marketStatus().label, ...r };
    },
  },
  {
    name: "get_price_history",
    title: "Get price history",
    description:
      "Price candles for an NSE stock or an index over a range: 1D (intraday), 1W, 1M, 6M, 1Y or 5Y. Returns a summary (open, close, high, low, % change) and up to 120 candles.",
    inputSchema: {
      type: "object",
      properties: {
        symbol: { type: "string", description: "NSE symbol, or an index: NIFTY, SENSEX, BANKNIFTY, FINNIFTY, NIFTYMIDSELECT." },
        range: { type: "string", enum: [...RANGES], default: "1M" },
      },
      required: ["symbol"],
      additionalProperties: false,
    },
    run: async (a) => {
      const range = oneOf<Range>(a.range, RANGES, "1M", "range");
      const raw = str(a.symbol, "symbol");
      const index = indexInfo(raw);
      if (index) {
        const rows = await indexCandles(index.id, range);
        return { index: index.id, name: index.name, unit: "points", range, summary: summary(rows), candles: thin(rows) };
      }
      const symbol = knownSymbol(raw);
      const rows = await candles(symbol, range);
      return { symbol, currency: "INR", range, summary: summary(rows), candles: thin(rows), url: stockUrl(symbol) };
    },
  },
  {
    name: "get_filings",
    title: "Get exchange filings",
    description:
      "A stock's latest announcements filed with NSE, newest first: results, board meetings, dividends, orders, management changes and the like, each with a link to the filing. Routine paperwork is left out. available is false when NSE couldn't be reached.",
    inputSchema: {
      type: "object",
      properties: {
        symbol: { type: "string", description: "NSE symbol, such as RELIANCE or HDFCBANK." },
        limit: { type: "integer", minimum: 1, maximum: 20, default: 10 },
      },
      required: ["symbol"],
      additionalProperties: false,
    },
    run: async (a) => {
      const symbol = knownSymbol(a.symbol);
      return { symbol, ...(await filings(symbol, intIn(a.limit, 1, 20, 10))), url: stockUrl(symbol) };
    },
  },
  {
    name: "get_shareholding",
    title: "Get shareholding pattern",
    description:
      "Who owns a company, from its quarterly shareholding pattern filed with NSE: percent of all shares held by promoters, foreign institutions (fii), domestic institutions (dii, mutual funds included) and everyone else, for the latest quarter and the one before. encumbered is the percent of the promoters' own shares pledged or otherwise encumbered. fii, dii, mf and encumbered are null when that quarter's file couldn't be read. available is false when NSE couldn't be reached.",
    inputSchema: {
      type: "object",
      properties: { symbol: { type: "string", description: "NSE symbol, such as RELIANCE or HDFCBANK." } },
      required: ["symbol"],
      additionalProperties: false,
    },
    run: async (a) => {
      const symbol = knownSymbol(a.symbol);
      return { symbol, ...(await shareholding(symbol)), unit: "percent of all shares", url: stockUrl(symbol) };
    },
  },
  ...COMPANY_TOOLS.map(companyTool),
  {
    name: "get_indices",
    title: "Get index levels",
    description: "Live levels of the Nifty 50, Sensex, Bank Nifty, Fin Nifty and Nifty Midcap Select, in points.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    run: async () => ({
      unit: "points",
      market: marketStatus().label,
      indices: (await indexLevels()).map((l) => ({ ...l, url: absolute(`/indices/${l.slug}`) })),
    }),
  },
  {
    name: "get_top_movers",
    title: "Get top movers",
    description: "Today's top NSE gainers, losers or most-traded stocks, by large, mid or small cap.",
    inputSchema: {
      type: "object",
      properties: {
        type: { type: "string", enum: Object.keys(MOVER_KINDS), default: "gainers" },
        cap: { type: "string", enum: Object.keys(CAPS), default: "large" },
        limit: { type: "integer", minimum: 1, maximum: 20, default: 10 },
      },
      additionalProperties: false,
    },
    run: async (a) => {
      const type = oneOf(a.type, Object.keys(MOVER_KINDS) as (keyof typeof MOVER_KINDS)[], "gainers", "type");
      const cap = oneOf(a.cap, Object.keys(CAPS) as (keyof typeof CAPS)[], "large", "cap");
      const list = await movers(type, cap, intIn(a.limit, 1, 20, 10));
      return { type, cap, currency: "INR", market: marketStatus().label, stocks: list.map((m) => ({ ...m, url: stockUrl(m.symbol) })) };
    },
  },
  {
    name: "get_market_map",
    title: "Get the market map",
    description:
      "Today's market map for Nifty 50, 100 or 500: every stock in the index grouped by NSE sector, biggest first, with market cap (₹ crore), price (₹) and today's change (%). Each sector and the whole map also carry a market-cap weighted change. available is false when prices couldn't be read.",
    inputSchema: {
      type: "object",
      properties: { universe: { type: "string", enum: ["50", "100", "500"], default: "50" } },
      additionalProperties: false,
    },
    run: async (a) => {
      const universe = oneOf(a.universe === undefined ? undefined : String(a.universe), ["50", "100", "500"] as const, "50", "universe");
      return { ...(await marketMap(universe)), currency: "INR", market: marketStatus().label, url: absolute("/stocks") };
    },
  },
  {
    name: "get_market_status",
    title: "Get NSE market status",
    description: "Whether the NSE equity market is open now, and when it next opens. Hours are 9:15 AM to 3:30 PM IST on trading days.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    run: async () => {
      const s = marketStatus();
      return { open: s.open, status: s.label, holiday: s.holiday, nextOpen: s.open ? null : nextOpen().toISOString(), timeZone: "Asia/Kolkata" };
    },
  },
];

/** Tool descriptions as MCP's tools/list returns them. */
export const toolList = () =>
  TOOLS.map(({ name, title, description, inputSchema }) => ({ name, title, description, inputSchema, annotations: { title, ...READ_ONLY } }));
