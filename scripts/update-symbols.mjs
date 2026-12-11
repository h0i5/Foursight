#!/usr/bin/env node
/**
 * Rebuilds app/components/symbols.tsx from NSE's own lists:
 *   main board: https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv
 *   SME (Emerge): https://nsearchives.nseindia.com/emerge/corporates/content/SME_EQUITY_L.csv
 *   ETFs: https://nsearchives.nseindia.com/content/equities/eq_etfseclist.csv
 *
 * Usage:
 *   node scripts/update-symbols.mjs            download both files from NSE
 *   node scripts/update-symbols.mjs --dry      show what would change, write nothing
 *   node scripts/update-symbols.mjs --from DIR use the three files saved in DIR under the names above
 *                                              (if NSE refuses the download, open the three links
 *                                              above in a browser and save them there)
 *
 * It prints the symbols added and removed, so renames and delistings are easy to review.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "app/components/symbols.tsx");
const SOURCES = [
  ["EQUITY_L.csv", "https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv", 1000],
  ["SME_EQUITY_L.csv", "https://nsearchives.nseindia.com/emerge/corporates/content/SME_EQUITY_L.csv", 100],
  ["eq_etfseclist.csv", "https://nsearchives.nseindia.com/content/equities/eq_etfseclist.csv", 50],
];

const args = process.argv.slice(2);
const dry = args.includes("--dry");
const fromIdx = args.indexOf("--from");
const fromDir = fromIdx >= 0 ? args[fromIdx + 1] : null;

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

function parse(text, file) {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  const header = splitCsv(lines[0]).map((h) => h.toUpperCase().replace(/_/g, " "));
  const iSym = header.indexOf("SYMBOL");
  // Companies have a name column; the ETF list has a fund name ("Underlying Asset")
  // and a short code name ("SecurityName").
  const iName = header.indexOf("NAME OF COMPANY");
  const iFund = header.indexOf("UNDERLYING ASSET");
  const iCode = header.indexOf("SECURITYNAME");
  if (iSym < 0 || (iName < 0 && iCode < 0)) throw new Error(`${file}: unexpected header ${lines[0]}`);
  const clean = (s) => (s ?? "").toUpperCase().replace(/\s+/g, " ").trim();
  return lines.slice(1).map((l) => {
    const cols = splitCsv(l);
    let name = clean(cols[iName]);
    if (iName < 0) {
      const fund = clean(cols[iFund]);
      name = /ETF|FUND|BEES/.test(fund) ? fund : clean(cols[iCode]);
    }
    return { symbol: clean(cols[iSym]), name, etf: iName < 0 };
  }).filter((r) => r.symbol);
}

async function load(file, url) {
  if (fromDir) return readFile(path.join(fromDir, file), "utf8");
  const res = await fetch(url, {
    headers: {
      // NSE turns away requests that don't look like a browser.
      "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36",
      Accept: "text/csv,*/*",
      Referer: "https://www.nseindia.com/",
    },
  });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}. Save the file by hand and use --from DIR.`);
  return res.text();
}

// Names in the current list, kept for ETFs: NSE's ETF file has no tidy fund name for every row.
const current = new Map(
  [...(await readFile(OUT, "utf8")).matchAll(/Scrip: "([^"]+)",\s*"Company Name":\s*"([^"]*)"/g)].map((m) => [m[1], m[2]]),
);
const before = new Set(current.keys());

const rows = new Map();
for (const [file, url, min] of SOURCES) {
  const list = parse(await load(file, url), file);
  // A short file means NSE sent an error page or a partial file: stop rather than drop stocks.
  if (list.length < min) throw new Error(`${file}: only ${list.length} rows, refusing to write a short list`);
  for (const r of list) {
    if (rows.has(r.symbol)) continue;
    rows.set(r.symbol, r.etf && current.has(r.symbol) ? current.get(r.symbol) : r.name);
  }
  console.log(`${file}: ${list.length} rows`);
}

const after = [...rows.keys()].sort();
const added = after.filter((s) => !before.has(s));
const removed = [...before].filter((s) => !rows.has(s)).sort();

console.log(`\nBefore: ${before.size}  After: ${after.length}`);
console.log(`Added (${added.length}): ${added.join(" ") || "none"}`);
console.log(`Removed (${removed.length}): ${removed.join(" ") || "none"}`);

if (dry) process.exit(0);

const body = after
  .map((s) => `  {\n    Scrip: ${JSON.stringify(s)},\n    "Company Name": ${JSON.stringify(rows.get(s))},\n  },`)
  .join("\n");
await writeFile(
  OUT,
  `// Generated by scripts/update-symbols.mjs from NSE's EQUITY_L.csv, SME_EQUITY_L.csv and eq_etfseclist.csv\n// on ${new Date().toISOString().slice(0, 10)}. Don't edit by hand: run the script again.\nexport const symbols = [\n${body}\n];\n`,
);
console.log(`\nWrote ${path.relative(ROOT, OUT)}`);
