#!/usr/bin/env node
/**
 * Rebuilds app/lib/logo-map.json: NSE symbol → company logo URL, from Groww's own company data.
 *
 * Sources, both the ones the backend already reads:
 *   - Groww's stock screener (all_stocks), walked page by page. Each record carries the company's logo.
 *   - Groww's top-movers lists for the Nifty 100, Midcap 100 and Smallcap 100, whose items carry
 *     company.logoUrl. These fill gaps the screener leaves.
 * Only https URLs are kept, and only for symbols in app/components/symbols.tsx.
 *
 * The site serves every logo through its own /logo/<SYMBOL> route, which reads this map, so the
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
const SPOT = ["RELIANCE", "TCS", "HDFCBANK", "INFY", "ADANIPOWER"];

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  Accept: "application/json, text/plain, */*",
  "Accept-Language": "en-US,en;q=0.9",
  Referer: "https://groww.in/",
  Origin: "https://groww.in",
};
const SCREENER = "https://groww.in/v1/api/stocks_data/v1/all_stocks";
// Groww's own site asks for small pages; try big ones first and step down if it refuses.
const PAGE_SIZES = [500, 100, 15];
const MAX_ROWS = 6000;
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
  if (!res.ok) throw new Error(`${new URL(url).pathname}: HTTP ${res.status}`);
  return res.json();
}

async function screenerPage(page, size) {
  return json(SCREENER, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      listFilters: { INDUSTRY: [], INDEX: [] },
      objFilters: { CLOSE_PRICE: { max: 100000, min: 0 }, MARKET_CAP: { min: 0, max: 3e15 } },
      page,
      size,
      sortBy: "NA",
      sortType: "ASC",
    }),
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fromScreener(map) {
  let size = 0;
  let first;
  for (const s of PAGE_SIZES) {
    try {
      first = await screenerPage(0, s);
      size = s;
      break;
    } catch (err) {
      warn(`screener at ${s} a page: ${err.message}`);
    }
  }
  if (!size) throw new Error("screener refused every page size");
  let seen = 0;
  let shown = false;
  for (let page = 0; page * size < MAX_ROWS; page++) {
    const data = page === 0 ? first : await screenerPage(page, size);
    const records = Array.isArray(data?.records) ? data.records : [];
    if (!shown && records[0]) {
      // Field names only, so a change in Groww's shape is easy to spot in the log.
      console.log(`screener record fields: ${Object.keys(records[0]).sort().join(", ")}`);
      shown = true;
    }
    if (records.length === 0) break;
    for (const r of records) {
      const s = sym(r?.nseScriptCode);
      if (s && httpsUrl(r?.logoUrl) && !map[s]) map[s] = r.logoUrl;
    }
    seen += records.length;
    const total = Number(data?.totalRecords);
    if (page % 10 === 0) console.log(`screener page ${page} (${size} a page): ${seen} rows so far`);
    if (Number.isFinite(total) && seen >= total) break;
    if (records.length < size) break;
    await sleep(150);
  }
  return seen;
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

  const found = {};
  let screenerRows = 0;
  try {
    screenerRows = await fromScreener(found);
  } catch (err) {
    warn(`screener: ${err.message}`);
  }
  const fromScreenerCount = Object.keys(found).length;
  const moverAdds = await fromMovers(found);

  const next = Object.fromEntries(
    Object.keys(found)
      .filter((s) => listed.has(s))
      .sort()
      .map((s) => [s, found[s]]),
  );
  const count = Object.keys(next).length;
  let prev = {};
  try {
    prev = JSON.parse(await readFile(OUT, "utf8"));
  } catch {}
  const prevCount = Object.keys(prev).length;

  const hosts = [...new Set(Object.values(next).map((u) => new URL(u).hostname))];
  const pct = ((count / listed.size) * 100).toFixed(1);
  const lines = [
    `Logos for ${count} of ${listed.size} listed symbols (${pct}%). Screener rows read: ${screenerRows}; logos from the screener: ${fromScreenerCount}, added from movers lists: ${moverAdds}. Previous map: ${prevCount}.`,
    `Image hosts: ${hosts.join(", ") || "none"}.`,
    ...SPOT.map((s) => `${s}: ${next[s] ? "logo" : "no logo"}`),
  ];
  for (const l of lines) notice(l);

  // Check that the spot-check images load the way the /logo route will fetch them: no Referer.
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
