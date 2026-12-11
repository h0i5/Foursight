#!/usr/bin/env node
/**
 * Rebuilds app/components/symbols.tsx, the list of NSE stocks and ETFs people can search and trade.
 *
 * Source: Groww's public instrument file. Groww quotes Foursight's prices, so the list holds
 * exactly what can be priced:
 *   https://growwapi-assets.groww.in/instruments/instrument.csv
 * We keep NSE rows in the cash segment (instrument type EQ) whose series is a traded equity series.
 * If Groww's file can't be read, the script falls back to NSE's own lists:
 *   https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv
 *   https://nsearchives.nseindia.com/emerge/corporates/content/SME_EQUITY_L.csv
 *   https://nsearchives.nseindia.com/content/equities/eq_etfseclist.csv
 *
 * A GitHub Action (.github/workflows/refresh-symbols.yml) runs this every morning and commits the
 * result. It refuses to write when the new list looks wrong (too short, or too many removals),
 * so a bad download keeps the last good list.
 *
 * Usage:
 *   node scripts/update-symbols.mjs                 download and write
 *   node scripts/update-symbols.mjs --dry           show what would change, write nothing
 *   node scripts/update-symbols.mjs --source nse    use NSE's lists instead of Groww's
 *   node scripts/update-symbols.mjs --from DIR      read the files from DIR instead of downloading
 *                                                   (instrument.csv, or NSE's three files)
 *   node scripts/update-symbols.mjs --allow-big     write even when many symbols disappear
 */
import { readFile, writeFile, appendFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "app/components/symbols.tsx");
const ISIN_FILE = path.join(ROOT, "scripts/symbols-isin.json");
const COMMIT_MSG = process.env.SYMBOLS_COMMIT_MSG;

const GROWW = ["instrument.csv", "https://growwapi-assets.groww.in/instruments/instrument.csv"];
const NSE = [
  ["EQUITY_L.csv", "https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv", 1000],
  ["SME_EQUITY_L.csv", "https://nsearchives.nseindia.com/emerge/corporates/content/SME_EQUITY_L.csv", 100],
  ["eq_etfseclist.csv", "https://nsearchives.nseindia.com/content/equities/eq_etfseclist.csv", 50],
];
// Equity series: EQ and BE/BZ (trade-for-trade) on the main board, SM/ST/SZ on NSE Emerge (SME).
// RR and IV are REITs and InvITs, which the list has always had; IT is NSE's institutional
// trading platform for small companies. Bonds, gold bonds and
// government securities have other series and stay out.
const SERIES = new Set(["EQ", "BE", "BZ", "SM", "ST", "SZ", "RR", "IV", "IT"]);
// Guard rails: past these the download is probably broken, so the last good list stays.
const MIN_TOTAL = 2500;
const MAX_SHRINK = 0.05; // the list may shrink by at most 5% in one run
const MAX_REMOVED = 150;

const args = process.argv.slice(2);
const dry = args.includes("--dry");
const allowBig = args.includes("--allow-big");
const argVal = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const fromDir = argVal("--from");
const sourceArg = argVal("--source");

const inCi = !!process.env.GITHUB_ACTIONS;
const notice = (msg) => console.log(inCi ? `::notice title=Stock list::${msg}` : msg);
const fail = (msg) => {
  console.error(inCi ? `::error title=Stock list::${msg}` : `Error: ${msg}`);
  process.exit(1);
};

/** Splits one CSV line, honouring double quotes. */
function splitCsv(line) {
  const out = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') (cur += '"'), i++;
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") out.push(cur), (cur = "");
    else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

const clean = (s) => (s ?? "").toUpperCase().replace(/\s+/g, " ").trim();
const lines = (text) => text.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());

/** Groww's file: one row per instrument across NSE and BSE, cash and F&O. */
function parseGroww(text) {
  const ls = lines(text);
  const header = splitCsv(ls[0]).map((h) => h.toLowerCase());
  const col = (n) => {
    const i = header.indexOf(n);
    if (i < 0) throw new Error(`no "${n}" column in instrument.csv`);
    return i;
  };
  const [iEx, iSeg, iType, iSer, iSym, iName, iIsin] = ["exchange", "segment", "instrument_type", "series", "trading_symbol", "name", "isin"].map(col);
  const rows = [];
  const series = {};
  const all = new Map(); // symbol -> where it appears, for the dry-run report
  for (const l of ls.slice(1)) {
    const c = splitCsv(l);
    if (dry && c[iSeg] === "CASH") {
      const k = clean(c[iSym]);
      all.set(k, [...(all.get(k) ?? []), `${c[iEx]}/${c[iType]}/${c[iSer]}/${c[iIsin]}/${c[iName]}`]);
    }
    if (c[iEx] !== "NSE" || c[iSeg] !== "CASH" || c[iType] !== "EQ") continue;
    const s = clean(c[iSer]);
    // Groww writes some symbols with their series on the end ("BLUECHIP-BE"); NSE's symbol has none.
    const symbol = clean(c[iSym]).replace(new RegExp(`-${s}$`), "");
    (series[s] ??= []).push(symbol);
    if (!SERIES.has(s)) continue;
    if (symbol) rows.push({ symbol, name: clean(c[iName]), isin: clean(c[iIsin]) });
  }
  return { rows, series, all };
}

/** NSE's three lists, used only when Groww's file can't be read. */
function parseNse(text, file) {
  const ls = lines(text);
  const header = splitCsv(ls[0]).map((h) => h.toUpperCase().replace(/_/g, " "));
  const iSym = header.indexOf("SYMBOL");
  // Companies have a name column; the ETF list has a fund name ("Underlying Asset")
  // and a short code name ("SecurityName").
  const iName = header.indexOf("NAME OF COMPANY");
  const iFund = header.indexOf("UNDERLYING ASSET");
  const iCode = header.indexOf("SECURITYNAME");
  const iIsin = header.findIndex((h) => h.startsWith("ISIN"));
  if (iSym < 0 || (iName < 0 && iCode < 0)) throw new Error(`${file}: unexpected header ${ls[0]}`);
  return ls
    .slice(1)
    .map((l) => {
      const c = splitCsv(l);
      let name = clean(c[iName]);
      if (iName < 0) {
        const fund = clean(c[iFund]);
        name = /ETF|FUND|BEES/.test(fund) ? fund : clean(c[iCode]);
      }
      return { symbol: clean(c[iSym]), name, isin: iIsin >= 0 ? clean(c[iIsin]) : "" };
    })
    .filter((r) => r.symbol);
}

async function load(file, url, headers = {}) {
  if (fromDir) return readFile(path.join(fromDir, file), "utf8");
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.text();
}

async function fromGroww() {
  const { rows, series, all } = parseGroww(await load(...GROWW));
  groww = all;
  const seen = Object.entries(series).map(([k, v]) => `${k || "(blank)"} ${v.length}`).join(", ");
  notice(`Groww: ${rows.length} NSE equity rows kept. Series seen: ${seen}`);
  // Examples of the series left out, to check nothing tradeable is being dropped.
  if (dry)
    notice(
      Object.entries(series)
        .filter(([k, v]) => !SERIES.has(k) && v.length >= 5)
        .map(([k, v]) => `${k}: ${v.slice(0, 6).join(" ")}`)
        .join(" | "),
    );
  if (rows.length < MIN_TOTAL) throw new Error(`Groww's file gave only ${rows.length} NSE equity rows`);
  return { rows, label: "Groww's instrument file" };
}

async function fromNse() {
  // NSE turns away requests that don't look like a browser.
  const headers = {
    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36",
    Accept: "text/csv,*/*",
    Referer: "https://www.nseindia.com/",
  };
  const rows = [];
  for (const [file, url, min] of NSE) {
    const list = parseNse(await load(file, url, headers), file);
    if (list.length < min) throw new Error(`${file}: only ${list.length} rows`);
    notice(`NSE ${file}: ${list.length} rows`);
    rows.push(...list);
  }
  return { rows, label: "NSE's EQUITY_L.csv, SME_EQUITY_L.csv and eq_etfseclist.csv" };
}

let groww = null;
const norm = (n) =>
  (n ?? "").toUpperCase().replace(/&/g, " AND ").replace(/\b(LIMITED|LTD|THE|INDIA|CO|COMPANY|CORPORATION|CORP)\b/g, "").replace(/[^A-Z0-9]/g, "");

const isinJson = (map) =>
  "{\n" + Object.keys(map).sort().map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(map[k])}`).join(",\n") + "\n}\n";

const currentText = await readFile(OUT, "utf8");
const current = new Map(
  [...currentText.matchAll(/Scrip: "([^"]+)",\s*"Company Name":\s*"([^"]*)"/g)].map((m) => [m[1], m[2]]),
);
const oldIsin = JSON.parse(await readFile(ISIN_FILE, "utf8").catch(() => "{}"));

let got;
try {
  got = sourceArg === "nse" ? await fromNse() : await fromGroww();
} catch (e) {
  if (sourceArg) fail(String(e.message ?? e));
  notice(`Groww's file couldn't be used (${e.message ?? e}); trying NSE's lists`);
  try {
    got = await fromNse();
  } catch (e2) {
    fail(`No source could be read, so the list stays as it is. Groww: ${e.message ?? e}. NSE: ${e2.message ?? e2}`);
  }
}

// Names already in the list stay as they are, so a refresh doesn't churn every line;
// new symbols take the source's name.
const names = new Map();
const isin = {};
for (const r of got.rows) {
  if (names.has(r.symbol)) continue;
  names.set(r.symbol, current.get(r.symbol) || r.name || r.symbol);
  if (r.isin) isin[r.symbol] = r.isin;
}

const before = new Set(current.keys());
const after = [...names.keys()].sort();
const added = after.filter((s) => !before.has(s));
const removed = [...before].filter((s) => !names.has(s)).sort();

// A symbol that left while its ISIN came back under a new symbol is a rename.
const byIsin = new Map(added.filter((s) => isin[s]).map((s) => [isin[s], s]));
const renamed = removed.filter((s) => oldIsin[s] && byIsin.has(oldIsin[s])).map((s) => [s, byIsin.get(oldIsin[s])]);
const renamedFrom = new Set(renamed.map(([a]) => a));
const renamedTo = new Set(renamed.map(([, b]) => b));
const listed = added.filter((s) => !renamedTo.has(s));
const delisted = removed.filter((s) => !renamedFrom.has(s));

const summary = [
  `Source: ${got.label}`,
  `Before: ${before.size}  After: ${after.length}`,
  `New (${listed.length}): ${listed.join(" ") || "none"}`,
  `Renamed (${renamed.length}): ${renamed.map(([a, b]) => `${a} → ${b}`).join(", ") || "none"}`,
  `Gone (${delisted.length}): ${delisted.join(" ") || "none"}`,
];
console.log(summary.join("\n"));
notice(`Before ${before.size}, after ${after.length}: ${listed.length} new, ${renamed.length} renamed, ${delisted.length} gone`);
// In CI the job log is hard to reach, so a dry run also lists the changes as notices.
if (dry && inCi) {
  for (let i = 0; i < listed.length && i < 900; i += 300) notice(`New ${i + 1}+: ${listed.slice(i, i + 300).join(" ")}`);
  notice(`Gone: ${delisted.join(" ") || "none"}`);
  if (groww) {
    // For each symbol that would go: where it still appears in Groww's file, and any new
    // symbol with the same company name (a likely rename).
    const newByName = new Map(listed.map((s) => [norm(names.get(s)), s]));
    const lines = delisted.map((s) => `${s}=${(groww.get(s) ?? ["absent"]).join(";")}${newByName.has(norm(current.get(s))) ? ` ~${newByName.get(norm(current.get(s)))}` : ""}`);
    for (let i = 0; i < lines.length; i += 40) notice(`Why gone: ${lines.slice(i, i + 40).join(" | ")}`);
  }
}
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, summary.map((l) => `- ${l}`).join("\n") + "\n");

// Guard rails: keep the last good list rather than write one that looks broken.
if (after.length < MIN_TOTAL) fail(`Only ${after.length} symbols, refusing to write a short list`);
if (!allowBig && after.length < before.size * (1 - MAX_SHRINK))
  fail(`The list would shrink from ${before.size} to ${after.length}. Check the source, then rerun with --allow-big if it's right`);
if (!allowBig && delisted.length > MAX_REMOVED)
  fail(`${delisted.length} symbols would disappear. Check the source, then rerun with --allow-big if it's right`);

if (!dry) {
  // ISINs are kept beside the list so later renames can be spotted.
  await writeFile(ISIN_FILE, isinJson(isin));
  if (added.length || removed.length) {
    const body = after
      .map((s) => `  {\n    Scrip: ${JSON.stringify(s)},\n    "Company Name": ${JSON.stringify(names.get(s))},\n  },`)
      .join("\n");
    await writeFile(
      OUT,
      `// Generated by scripts/update-symbols.mjs from ${got.label}\n// on ${new Date().toISOString().slice(0, 10)}. Don't edit by hand: run the script again.\nexport const symbols = [\n${body}\n];\n`,
    );
    console.log(`\nWrote ${path.relative(ROOT, OUT)}`);
  } else console.log("No change to the list.");
  if (COMMIT_MSG) {
    const title = `Update the stock list: ${listed.length} new, ${renamed.length} renamed, ${delisted.length} gone`;
    await writeFile(COMMIT_MSG, `${title}\n\n${summary.join("\n")}\n`);
  }
}
