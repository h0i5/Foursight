#!/usr/bin/env node
/**
 * Rebuilds app/lib/logo-map.json: NSE symbol → company logo URL, from Groww's own company data.
 *
 * Groww's stock screener carries no logos (its records have no logo field), so they come from:
 *   1. Groww's top-movers lists for the Nifty 100, Midcap 100 and Smallcap 100, whose items carry
 *      company.logoUrl. This is also where Groww's naming shows (an old symbol, an "X" suffix).
 *   2. For every other listed symbol, Groww's logo files at their usual address,
 *      https://assets-netstorage.groww.in/stock-assets/logos2/<SYMBOL>.webp (or <SYMBOL>X.png, <SYMBOL>.png).
 *      Each one is requested and kept only when it answers 200 with an image.
 *   3. Logos already in the map, which stay while the symbol is listed and the file still loads.
 *   4. For the rest, Groww's own search: the result for that NSE symbol (or its company page)
 *      names a logo, which is kept when the file loads.
 *   5. Second source, for symbols Groww has no logo for: TradingView's stock screener lists every
 *      NSE symbol with a logo id, and the logo is the SVG at
 *      https://s3-symbol-logo.tradingview.com/<logo id>.svg, kept when it loads.
 * Only https URLs are kept, and only for symbols in app/components/symbols.tsx.
 *
 * The site doesn't read this map. A separate daily job copies each logo it names into the assets
 * bucket (https://assets.foursight.harshiyer.in/logos/<SYMBOL>), where the site loads it, so the
 * page never loads an image from Groww directly.
 *
 * A GitHub Action (.github/workflows/refresh-logos.yml) runs this every morning after the stock
 * list refresh and commits the result. It refuses to write a map that shrank by more than half
 * (or came back empty), so a bad day keeps the last good map.
 *
 * Usage:
 *   node scripts/update-logos.mjs              download and write
 *   node scripts/update-logos.mjs --dry        report coverage, write nothing
 *   node scripts/update-logos.mjs --allow-big  write even when the map shrank a lot
 */
import { readFile, writeFile, appendFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "app/lib/logo-map.json");
const SYMBOLS = path.join(ROOT, "app/components/symbols.tsx");
const SPOT = ["RELIANCE", "TCS", "HDFCBANK", "INFY", "ADANIPOWER", "SUZLON"];

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  Accept: "application/json, text/plain, */*",
  "Accept-Language": "en-US,en;q=0.9",
  Referer: "https://groww.in/",
  Origin: "https://groww.in",
};
const TRENDS = (index, type) =>
  `https://groww.in/v1/api/stocks_data/explore/v2/indices/${index}/market_trends?discovery_filter_types=${type}&size=50`;
const INDICES = ["GIDXNIFTY100", "GIDXNIFMDCP100", "GIDXNIFSMCP100"];
const TYPES = ["TOP_GAINERS", "TOP_LOSERS", "TRADED_BY_VOLUME"];

const args = process.argv.slice(2);
const dry = args.includes("--dry");
const allowBig = args.includes("--allow-big");
const inCi = !!process.env.GITHUB_ACTIONS;
const notice = (msg) => console.log(inCi ? `::notice title=Logos::${msg}` : msg);
const warn = (msg) => console.log(inCi ? `::warning title=Logos::${msg}` : `Warning: ${msg}`);
const fail = (msg) => {
  console.error(inCi ? `::error title=Logos::${msg}` : `Error: ${msg}`);
  process.exit(1);
};
const summary = async (text) => {
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, text + "\n");
};

const httpsUrl = (u) => typeof u === "string" && /^https:\/\/[^\s"'<>]+$/.test(u);
const sym = (s) => (typeof s === "string" ? s.trim().toUpperCase() : "");

async function json(url, init = {}) {
  const res = await fetch(url, { ...init, headers: { ...HEADERS, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) {
    const err = new Error(`${new URL(url).pathname}: HTTP ${res.status}`);
    err.status = res.status;
    err.retryAfter = Number(res.headers.get("retry-after")) || 0;
    throw err;
  }
  return res.json();
}

const LOGO_BASE = "https://assets-netstorage.groww.in/stock-assets/logos2/";
const PROBE_CONCURRENCY = 12;

/** true when the URL answers 200 with an image. HEAD first; GET when HEAD isn't allowed. */
async function isImage(url) {
  for (const method of ["HEAD", "GET"]) {
    try {
      const res = await fetch(url, { method, signal: AbortSignal.timeout(10_000) });
      if (method === "GET") await res.arrayBuffer().catch(() => {});
      if (res.status === 405 && method === "HEAD") continue;
      return res.ok && /^image\//.test(res.headers.get("content-type") ?? "");
    } catch {
      return false;
    }
  }
  return false;
}

/** Tries Groww's usual logo address for each symbol, a few at a time. */
async function probe(symbols, map) {
  let found = 0;
  let next = 0;
  async function worker() {
    while (next < symbols.length) {
      const s = symbols[next++];
      const enc = encodeURIComponent(s);
      for (const url of [`${LOGO_BASE}${enc}.webp`, `${LOGO_BASE}${enc}X.png`, `${LOGO_BASE}${enc}.png`]) {
        if (await isImage(url)) {
          map[s] = url;
          found++;
          break;
        }
      }
    }
  }
  await Promise.all(Array.from({ length: PROBE_CONCURRENCY }, worker));
  return found;
}

const SEARCH = (q) =>
  `https://groww.in/v1/api/search/v3/query/global/st_query?page=0&query=${encodeURIComponent(q)}&size=6&web=true`;
const COMPANY = (id) =>
  `https://groww.in/v1/api/stocks_data/v1/company/search_id/${encodeURIComponent(id)}?fields=COMPANY_HEADER&page=0&size=10`;
// Groww's search refuses bursts (HTTP 429), so ask one at a time, pause between lookups, back
// off when refused, and stop at a time budget. Each day's finds stay in the map, so the gaps
// fill in over a few runs.
const SEARCH_GAP_MS = 1500;
const SEARCH_BUDGET_MS = 15 * 60_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** json(), retried with growing pauses while Groww answers 429. */
async function politeJson(url, stats) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await json(url);
    } catch (err) {
      if (err.status !== 429 || attempt >= 3) throw err;
      stats.throttled++;
      await sleep(Math.max(err.retryAfter * 1000, 20_000 * 2 ** attempt));
    }
  }
}

/** Every plain object inside a JSON value, depth first. */
function* objects(v, depth = 0) {
  if (depth > 8 || v == null || typeof v !== "object") return;
  if (!Array.isArray(v)) yield v;
  for (const x of Array.isArray(v) ? v : Object.values(v)) yield* objects(x, depth + 1);
}
/** The first https value under a key that names a logo, anywhere in the object. */
function logoIn(v) {
  for (const o of objects(v)) {
    for (const [k, x] of Object.entries(o)) if (/logo/i.test(k) && httpsUrl(x)) return x;
  }
  return null;
}
/** Does this search result describe the stock with this NSE symbol? */
function isSymbol(o, s) {
  return Object.entries(o).some(([k, x]) => /nse|symbol|scrip/i.test(k) && !/bse/i.test(k) && sym(x) === s);
}

/**
 * For symbols still without a logo: look each one up in Groww's own search, and when the
 * matching result names a logo (or its company page does), keep it if the file loads.
 * Records which response keys it saw, so a change on Groww's side shows in the run's notes.
 */
async function fromSearch(symbols, map, stats) {
  const until = Date.now() + SEARCH_BUDGET_MS;
  let found = 0;
  let refusedInARow = 0;
  for (const s of symbols) {
    if (Date.now() > until) break;
    // Still refused after backing off several times in a row: try again tomorrow.
    if (refusedInARow >= 3) break;
    stats.tried++;
    try {
      const res = await politeJson(SEARCH(s), stats);
      stats.ok++;
      refusedInARow = 0;
      const hit = [...objects(res)].find((o) => isSymbol(o, s));
      if (hit) {
        stats.matched++;
        for (const k of Object.keys(hit)) stats.keys.add(k);
        let url = logoIn(hit);
        const id = hit.search_id ?? hit.searchId;
        if (!url && typeof id === "string") {
          await sleep(SEARCH_GAP_MS);
          url = logoIn(await politeJson(COMPANY(id), stats).catch(() => null));
          if (url) stats.viaCompany++;
        }
        if (url && (await isImage(url))) {
          map[s] = url;
          found++;
        }
      }
    } catch (err) {
      stats.failed++;
      if (err.status === 429) refusedInARow++;
      if (stats.failed <= 3) warn(`search ${s}: ${err.message}`);
    }
    await sleep(SEARCH_GAP_MS);
  }
  return found;
}

const TV_SCAN = "https://scanner.tradingview.com/india/scan";
const TV_LOGO = (id) => `https://s3-symbol-logo.tradingview.com/${id}.svg`;

/**
 * Second source: TradingView's screener names a logo for most NSE symbols. Only plain logo ids
 * are used (letters, digits and dashes), which leaves out country flags and the like, and each
 * logo is kept only when the file loads as an image.
 */
async function fromTradingView(symbols, map, stats) {
  if (!symbols.length) return 0;
  let rows = [];
  try {
    const res = await fetch(TV_SCAN, {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": HEADERS["User-Agent"], Origin: "https://www.tradingview.com", Referer: "https://www.tradingview.com/" },
      body: JSON.stringify({
        filter: [{ left: "exchange", operation: "equal", right: "NSE" }],
        columns: ["name", "logoid"],
        range: [0, 10000],
      }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    rows = (await res.json())?.data ?? [];
  } catch (err) {
    warn(`TradingView screener: ${err.message}`);
    return 0;
  }
  stats.rows = rows.length;
  // NSE symbol -> logo id. TradingView writes "&" and "-" as "_" in a few symbols, so also match
  // on letters and digits alone.
  const ids = new Map();
  const loose = new Map();
  const key = (s) => s.replace(/[^A-Z0-9]/g, "");
  for (const r of rows) {
    const s = sym(String(r?.s ?? "").split(":")[1]);
    const id = r?.d?.[1];
    if (!s || typeof id !== "string" || !/^[a-z0-9][a-z0-9-]{0,80}$/.test(id)) continue;
    ids.set(s, id);
    if (!loose.has(key(s))) loose.set(key(s), id);
  }
  stats.withLogo = ids.size;
  const want = symbols.map((s) => [s, ids.get(s) ?? loose.get(key(s))]).filter(([, id]) => id);
  let found = 0;
  let next = 0;
  await Promise.all(
    Array.from({ length: PROBE_CONCURRENCY }, async () => {
      while (next < want.length) {
        const [s, id] = want[next++];
        if (await isImage(TV_LOGO(id))) {
          map[s] = TV_LOGO(id);
          found++;
        }
      }
    }),
  );
  return found;
}

async function fromMovers(map) {
  let n = 0;
  for (const index of INDICES) {
    for (const type of TYPES) {
      try {
        const res = await json(TRENDS(index, type));
        const cat = res?.categoryResponseMap?.[type];
        const items = Array.isArray(cat) ? cat : cat?.items ?? [];
        for (const it of items) {
          const s = sym(it?.company?.nseScriptCode);
          const u = it?.company?.logoUrl;
          if (s && httpsUrl(u) && !map[s]) (map[s] = u), n++;
        }
      } catch (err) {
        warn(`movers ${index} ${type}: ${err.message}`);
      }
    }
  }
  return n;
}

async function main() {
  const symbolsText = await readFile(SYMBOLS, "utf8");
  const listed = new Set([...symbolsText.matchAll(/Scrip:\s*"([^"]+)"/g)].map((m) => m[1].toUpperCase()));
  if (listed.size < 1000) fail(`only ${listed.size} symbols in symbols.tsx; refusing to build a map against it`);

  let prev = {};
  try {
    prev = JSON.parse(await readFile(OUT, "utf8"));
  } catch {}
  const prevCount = Object.keys(prev).length;

  const found = {};
  const moverAdds = await fromMovers(found);
  // Keep last run's logos for symbols the movers didn't cover, if the file still loads.
  const carried = Object.keys(prev).filter((s) => listed.has(s) && !found[s] && httpsUrl(prev[s]));
  const kept = {};
  await Promise.all(
    Array.from({ length: PROBE_CONCURRENCY }, async (_, w) => {
      for (let i = w; i < carried.length; i += PROBE_CONCURRENCY) {
        const s = carried[i];
        if (await isImage(prev[s])) kept[s] = prev[s];
      }
    }),
  );
  Object.assign(found, kept);
  const rest = [...listed].filter((s) => !found[s]).sort();
  const probed = await probe(rest, found);
  const stats = { tried: 0, ok: 0, matched: 0, failed: 0, throttled: 0, viaCompany: 0, keys: new Set() };
  const searched = await fromSearch([...listed].filter((s) => !found[s]).sort(), found, stats);
  const tv = { rows: 0, withLogo: 0 };
  const second = await fromTradingView([...listed].filter((s) => !found[s]).sort(), found, tv);

  const next = Object.fromEntries(
    Object.keys(found)
      .filter((s) => listed.has(s))
      .sort()
      .map((s) => [s, found[s]]),
  );
  const count = Object.keys(next).length;
  const hosts = [...new Set(Object.values(next).map((u) => new URL(u).hostname))];
  const pct = ((count / listed.size) * 100).toFixed(1);
  const lines = [
    `Logos for ${count} of ${listed.size} listed symbols (${pct}%): ${moverAdds} from movers lists, ${Object.keys(kept).length} kept from the last map, ${probed} found at Groww's usual address, ${searched} through Groww's search (${stats.viaCompany} of them from company pages). Previous map: ${prevCount}.`,
    `Search: ${stats.tried} of the remaining symbols tried, ${stats.ok} answered, ${stats.matched} matched a symbol, ${stats.failed} failed, ${stats.throttled} rate-limit pauses. Result fields: ${[...stats.keys].sort().join(", ") || "none"}.`,
    `Second source (TradingView): ${tv.rows} NSE rows, ${tv.withLogo} with a logo id, ${second} logos added for symbols Groww has none for.`,
    `Still without a logo: ${listed.size - count} symbols. They show the company's initials.`,
    `Image hosts: ${hosts.join(", ") || "none"}.`,
    ...SPOT.map((s) => `${s}: ${next[s] ? "logo" : "no logo"}`),
  ];
  for (const l of lines) notice(l);

  // Check that the spot-check images load the way a server fetches them: no Referer.
  for (const s of SPOT) {
    if (!next[s]) continue;
    try {
      const r = await fetch(next[s], { signal: AbortSignal.timeout(15_000) });
      const t = r.headers.get("content-type");
      const len = (await r.arrayBuffer()).byteLength;
      notice(`${s} image: HTTP ${r.status}, ${t}, ${len} bytes`);
    } catch (err) {
      warn(`${s} image: ${err.message}`);
    }
  }
  await summary(["### Company logos", "", ...lines.map((l) => `- ${l}`)].join("\n"));

  if (count === 0) fail("no logos found; keeping the last map");
  if (!allowBig && prevCount > 0 && count < prevCount * 0.5) {
    fail(`map would shrink from ${prevCount} to ${count}; keeping the last map (use --allow-big to override)`);
  }
  if (dry) return;
  const text = "{\n" + Object.entries(next).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n") + "\n}\n";
  await writeFile(OUT, text);
  notice(`wrote ${OUT.replace(ROOT + "/", "")}`);
}

main().catch((err) => fail(err.stack || String(err)));
