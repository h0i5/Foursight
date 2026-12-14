// Same-look check: does a branch render every page exactly as main does?
//
// Usage: node same-look.mjs <mainUrl> <branchUrl> <outDir>
//
// Opens the same pages at a phone and a desktop width on both servers and compares
// the screenshots pixel by pixel. To make the two runs comparable it:
//   - answers every backend call with the same fixed data (no live prices),
//   - blocks logos (/logo/* and the assets bucket) so every avatar shows its letter fallback,
//   - freezes the clock and turns off animations and transitions.
// A page that differs gets a diff image (changed pixels in red) in outDir, and the
// script exits 1. It needs playwright, pixelmatch and pngjs installed beside it.
import { chromium } from "playwright";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import fs from "node:fs";

const [MAIN, BRANCH, OUT = "same-look"] = process.argv.slice(2);
if (!MAIN || !BRANCH) {
  console.error("Usage: node same-look.mjs <mainUrl> <branchUrl> [outDir]");
  process.exit(2);
}
fs.mkdirSync(OUT, { recursive: true });

const PAGES = [
  ["landing", "/"],
  ["explore", "/stocks"],
  ["topmovers", "/topmovers"],
  ["stock", "/stocks/RELIANCE"],
  ["unknown-stock", "/stocks/NOTASTOCK"],
  ["search", "/search"],
  ["login", "/login"],
  ["signup", "/signup"],
  ["portfolio", "/portfolio"],
  ["watchlist", "/watchlist"],
  ["credits", "/credits"],
  ["terms", "/terms"],
  ["privacy", "/privacy"],
  ["agents", "/agents"],
  ["connect", "/connect?request=test"],
];
const SIZES = [
  [390, 844],
  [1280, 800],
];
// 11:30 IST on a Wednesday, so the market reads as open on both runs.
const NOW = new Date("2026-12-09T06:00:00Z");

/* ─── Fixed backend answers ─────────────────────────────────────────── */

const NOW_S = Math.floor(NOW.getTime() / 1000);
const wave = (n, stepS, base) =>
  Array.from({ length: n }, (_, i) => [NOW_S - (n - i) * stepS, Math.round((base + Math.sin(i / 5) * base * 0.02 + i * 0.1) * 100) / 100]);
const company = (sym, name, ltp, ch) => ({
  company: { nseScriptCode: sym, companyName: name },
  stats: { ltp, dayChange: ch, dayChangePerc: Math.round((ch / (ltp - ch)) * 10000) / 100 },
});
const GAINERS = [
  company("TATASTEEL", "TATA STEEL LIMITED", 152.4, 4.1),
  company("INFY", "INFOSYS LIMITED", 1890.2, 31.5),
  company("ITC", "ITC LIMITED", 455.3, 6.2),
  company("SBIN", "STATE BANK OF INDIA", 812.9, 9.8),
  company("WIPRO", "WIPRO LIMITED", 301.7, 2.9),
  company("HCLTECH", "HCL TECHNOLOGIES LIMITED", 1712.0, 14.4),
];
const LOSERS = [
  company("HDFCBANK", "HDFC BANK LIMITED", 1650.1, -22.3),
  company("TCS", "TATA CONSULTANCY SERVICES LIMITED", 3980.5, -41.0),
  company("LT", "LARSEN & TOUBRO LIMITED", 3555.0, -30.2),
  company("AXISBANK", "AXIS BANK LIMITED", 1120.4, -8.7),
  company("MARUTI", "MARUTI SUZUKI INDIA LIMITED", 12450.0, -95.0),
  company("ONGC", "OIL AND NATURAL GAS CORPORATION LIMITED", 265.2, -1.9),
];
const index = (value, ch) => ({ value, ltp: value, dayChange: ch, dayChangePerc: Math.round((ch / (value - ch)) * 10000) / 100 });

const API = {
  "/getStockQuote": () => ({
    stockQuote: {
      symbol: "RELIANCE", ltp: 1450.5, close: 1440, open: 1442, high: 1460, low: 1435, volume: 5234567,
      dayChange: 10.5, dayChangePerc: 0.73, tsInMillis: NOW.getTime(), totalBuyQty: 120000, totalSellQty: 95000,
      lowPriceRange: 1296, highPriceRange: 1584, source: "groww",
    },
  }),
  "/getCandles": () => {
    const c = (candles) => ({ candles, source: "groww", data: { candles, source: "groww" } });
    return {
      dailyCandles: c(wave(75, 300, 1445)),
      weeklyCandles: c(wave(80, 3600, 1420)),
      monthlyCandles: c(wave(90, 8 * 3600, 1400)),
      yearlyCandles: c(wave(120, 3 * 86400, 1300)),
    };
  },
  "/topmovers": () => ({ TOP_GAINERS: { items: GAINERS }, TOP_LOSERS: { items: LOSERS }, TOP_VOLUME: { items: GAINERS } }),
  "/getTopMovers": () => {
    const caps = (l) => ({ LARGECAP: { items: l }, MIDCAP: { items: l.slice(0, 4) }, SMALLCAP: { items: l.slice(2) } });
    return { TOP_GAINERS: caps(GAINERS), TOP_LOSERS: caps(LOSERS) };
  },
  "/getIndices": () => ({
    data: {
      exchangeAggRespMap: {
        NSE: {
          indexLivePointsMap: {
            NIFTY: index(24850.2, 120.4),
            BANKNIFTY: index(53210.7, -210.3),
            FINNIFTY: index(23980.1, 40.2),
            NIFTYMIDSELECT: index(12890.5, 15.6),
          },
          priceLivePointsMap: {},
        },
        BSE: { indexLivePointsMap: { 1: index(81520.4, 402.9) }, priceLivePointsMap: {} },
      },
    },
  }),
  "/getMarketCap": () => ({
    data: {
      records: [...GAINERS, ...LOSERS].map((m, i) => ({
        nseScriptCode: m.company.nseScriptCode,
        companyName: m.company.companyName,
        livePriceDto: m.stats,
        marketCap: (20 - i) * 1e12,
        yearlyHighPrice: m.stats.ltp * 1.2,
        yearlyLowPrice: m.stats.ltp * 0.8,
      })),
    },
  }),
  "/getOrderBook": () => ({
    orderData: {
      buyBook: [1450.4, 1450.3, 1450.2, 1450.1, 1450].map((price, i) => ({ price, qty: 100 * (i + 2) })),
      sellBook: [1450.5, 1450.6, 1450.7, 1450.8, 1450.9].map((price, i) => ({ price, qty: 90 * (i + 2) })),
      tsInMillis: NOW.getTime(),
    },
  }),
  "/announcements": () => ({ articles: [] }),
};

async function answer(route) {
  const url = new URL(route.request().url());
  const path = url.pathname.replace(/^\/api\/v1/, "");
  const make = API[path];
  if (!make) {
    return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ message: "not in the same-look fixtures" }) });
  }
  return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(make()) });
}

const STILL = `*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}`;

/* ─── Run ───────────────────────────────────────────────────────────── */

async function shoot(browser, base, [w, h], path) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    deviceScaleFactor: 1,
    isMobile: w < 768,
    hasTouch: w < 1024,
    reducedMotion: "reduce",
    colorScheme: "light",
    timezoneId: "Asia/Kolkata",
    locale: "en-IN",
  });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(NOW);
  await page.route(/\/api\/v[12]\//, answer);
  await page.route(/\/logo\/|assets\.foursight\.harshiyer\.in\/logos\//, (r) => r.abort());
  await page.route(/\/_vercel\//, (r) => r.abort());
  try {
    await page.goto(base + path, { waitUntil: "networkidle", timeout: 45000 });
  } catch {
    await page.waitForTimeout(3000);
  }
  await page.addStyleTag({ content: STILL });
  await page.waitForTimeout(1500);
  const buf = await page.screenshot({ fullPage: true });
  await ctx.close();
  return PNG.sync.read(buf);
}

// PAGES ("stock,login"): only these pages (the CI passes the ones a change can reach).
// The unknown-stock screen goes with stock.
const ONLY = process.env.PAGES ? new Set(process.env.PAGES.split(",")) : null;
const want = (key) => !ONLY || ONLY.has(key) || (key === "unknown-stock" && ONLY.has("stock"));
// Screens shot side by side, each a fresh context on main and then on the branch.
const WORKERS = Math.max(1, Number(process.env.WORKERS ?? 3));

const browser = await chromium.launch();
const rows = [];
const jobs = SIZES.flatMap((size) => PAGES.filter(([key]) => want(key)).map(([key, path]) => ({ size, key, path })));
await Promise.all(Array.from({ length: WORKERS }, () => worker()));
async function worker() {
  for (let job; (job = jobs.shift()); ) {
    const { size, key, path } = job;
    const tag = `${key}-${size[0]}`;
    const a = await shoot(browser, MAIN, size, path);
    const b = await shoot(browser, BRANCH, size, path);
    let changed;
    if (a.width !== b.width || a.height !== b.height) {
      changed = `size ${a.width}x${a.height} on main, ${b.width}x${b.height} on the branch`;
      fs.writeFileSync(`${OUT}/${tag}-main.png`, PNG.sync.write(a));
      fs.writeFileSync(`${OUT}/${tag}-branch.png`, PNG.sync.write(b));
    } else {
      const diff = new PNG({ width: a.width, height: a.height });
      const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.1 });
      if (n > 0) {
        changed = `${n} pixels`;
        fs.writeFileSync(`${OUT}/${tag}-main.png`, PNG.sync.write(a));
        fs.writeFileSync(`${OUT}/${tag}-branch.png`, PNG.sync.write(b));
        fs.writeFileSync(`${OUT}/${tag}-diff.png`, PNG.sync.write(diff));
      }
    }
    rows.push({ tag, changed });
    console.log(changed ? `DIFFERS  ${tag}: ${changed}` : `same     ${tag}`);
  }
}
await browser.close();
rows.sort((a, b) => a.tag.localeCompare(b.tag, "en", { numeric: true }));

const differ = rows.filter((r) => r.changed);
console.log(`\n${rows.length} screens compared, ${differ.length} differ.`);
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(rows, null, 1));
process.exit(differ.length ? 1 : 0);
