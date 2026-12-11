import { symbols } from "@/app/components/symbols";

export type Hit = { symbol: string; name: string };

/**
 * Stocks people look for most (the Nifty 50 and a few heavily traded names). Among matches
 * of the same kind these come first, so "inf" puts Infosys above Infibeam and "tata" starts
 * with Tata Motors and Tata Steel. Earlier in the list ranks higher.
 */
const POPULAR = [
  "RELIANCE", "HDFCBANK", "TCS", "INFY", "ICICIBANK", "BHARTIARTL", "SBIN", "ITC", "LT", "HINDUNILVR",
  "KOTAKBANK", "AXISBANK", "BAJFINANCE", "MARUTI", "SUNPHARMA", "M&M", "HCLTECH", "NTPC", "TITAN",
  "ULTRACEMCO", "TATAMOTORS", "TMPV", "TATASTEEL", "ONGC", "ADANIENT", "ADANIPORTS", "ASIANPAINT",
  "POWERGRID", "WIPRO", "COALINDIA", "BAJAJFINSV", "NESTLEIND", "JSWSTEEL", "GRASIM", "TECHM",
  "HINDALCO", "SBILIFE", "HDFCLIFE", "DRREDDY", "CIPLA", "EICHERMOT", "BAJAJ-AUTO", "HEROMOTOCO",
  "APOLLOHOSP", "BRITANNIA", "TRENT", "BEL", "SHRIRAMFIN", "INDUSINDBK", "JIOFIN", "ETERNAL", "ZOMATO",
  "TATACONSUM", "BPCL", "TATAPOWER", "HAL", "IRCTC", "DMART", "LICI", "DLF", "VEDL", "PNB",
  "BANKBARODA", "ADANIPOWER", "ADANIGREEN", "PAYTM", "YESBANK", "IDEA", "SUZLON", "IRFC", "NYKAA",
];
const pop = new Map(POPULAR.map((s, i) => [s, i]));

type Entry = Hit & { sym: string; low: string; words: string[] };
let index: Entry[] | null = null;

const clean = (s: string) => s.toLowerCase().replace(/\s+(limited|ltd\.?)$/, "").trim();

function build(): Entry[] {
  const seen = new Set<string>();
  const out: Entry[] = [];
  for (const s of symbols as { Scrip: string; "Company Name": string }[]) {
    if (seen.has(s.Scrip)) continue;
    seen.add(s.Scrip);
    const low = clean(s["Company Name"]);
    out.push({ symbol: s.Scrip, name: s["Company Name"], sym: s.Scrip.toLowerCase(), low, words: low.split(/[\s.&(),/-]+/).filter(Boolean) });
  }
  return out;
}

/**
 * Matches for what someone typed, best first, from the bundled list of listed stocks. Runs in
 * the browser: typing never calls the server. Order: exact symbol or name, then symbol or name
 * starting with it, then any word of the name starting with it, then anywhere inside. Popular
 * stocks move up one step and come first within each, then shorter symbols.
 */
export function searchStocks(query: string, limit = 30): Hit[] {
  const q = clean(query).replace(/\s+/g, " ");
  if (!q) return [];
  index ??= build();
  const scored: [number, Entry][] = [];
  for (const e of index) {
    let tier: number;
    if (e.sym === q || e.low === q) tier = 0;
    else if (e.sym.startsWith(q) || e.low.startsWith(q)) tier = 1;
    else if (e.words.some((w) => w.startsWith(q))) tier = 2;
    else if (e.sym.includes(q) || e.low.includes(q)) tier = 3;
    else continue;
    // A popular stock found by a word of its name ranks with symbol matches: "airtel" is Bharti Airtel.
    if (tier > 1 && pop.has(e.symbol)) tier -= 1;
    scored.push([tier, e]);
  }
  scored.sort(([ta, a], [tb, b]) => {
    if (ta !== tb) return ta - tb;
    const pa = pop.get(a.symbol) ?? 1e3;
    const pb = pop.get(b.symbol) ?? 1e3;
    if (pa !== pb) return pa - pb;
    if (a.sym.length !== b.sym.length) return a.sym.length - b.sym.length;
    return a.sym < b.sym ? -1 : 1;
  });
  return scored.slice(0, limit).map(([, e]) => ({ symbol: e.symbol, name: e.name }));
}

/* ─── Recent searches, kept on this device only ─────────────────────────── */

const KEY = "foursight:recent-searches";
const MAX_RECENT = 6;

export function recentSearches(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((s) => typeof s === "string").slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

export function rememberSearch(symbol: string) {
  try {
    const next = [symbol, ...recentSearches().filter((s) => s !== symbol)].slice(0, MAX_RECENT);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
}

export function clearRecentSearches() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
