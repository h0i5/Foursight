// Load check: does every page load without moving, and without showing the wrong
// signed-in state first?
//
// Usage:
//   node load-check.mjs serve                 # fake backend on :4010 (start it before `next build`)
//   node load-check.mjs <siteUrl> <outDir>    # run the check against a built site
//   node load-check.mjs motion <siteUrl> <outDir>  # the phone tab bar's motion, frame by frame
//
// The site must be built with NEXT_PUBLIC_API_URL=http://127.0.0.1:4010/api/v1, so the
// Next.js proxy's server-side token check reaches the fake backend and accepts the test
// token. In the browser every backend call is answered from the same fixtures, after a
// delay, so skeletons are on screen long enough for any mismatch to show as a shift.
// Fonts and company logos are delayed too, so a font swap or a logo that pops in shows up.
//
// For every page, signed out and signed in, at a phone, 1440 and 1920 width, in light and
// dark, it records:
//   - CLS: the sum of layout shifts from first paint until the page has settled, with the
//     elements that moved. Anything above LIMIT fails.
//   - Wrong sign-in state: signed in, a "Sign in" / "Get started" link or the "Sign in to
//     see this" prompt was visible at any point; signed out, the account button was.
//   - Overlapping controls: once the page has settled, any two buttons, links or fields
//     whose boxes overlap (a Save button sliding out of its field onto the next line, say).
//     This one fails the run even with REPORT_ONLY=1, since it is always a broken layout.
//   - Square highlights: a hover or press background on anything that isn't the shared
//     rounded row highlight (.row-hover in app/globals.css) or fully round, and a
//     .row-hover that a box around it clips at the sides. Also fails even with REPORT_ONLY=1.
//   - Moves on hover (the 1440 size, both themes): with the mouse resting on and sweeping
//     across each chart, then leaving it, nothing in the page's flow may move up or down,
//     even by 1px. Also fails even with REPORT_ONLY=1.
// Screenshots of the first frames and the settled page are saved for every failure, and
// for every page when SHOTS=1.
// Exits 1 when anything fails, unless REPORT_ONLY=1.
// Env: SIZES ("390x844,1440x900"), THEMES ("light,dark"), PAGES ("home,stock"), CLS_LIMIT,
//      WORKERS (pages loading side by side per size, default 1).
import fs from "node:fs";
import http from "node:http";

const LIMIT = Number(process.env.CLS_LIMIT ?? 0.001);
const API_DELAY = 1200; // ms before each backend answer in the browser
const FONT_DELAY = 700;
const LOGO_DELAY = 900;
// Logos: the old /logo/ route and the assets bucket. The bucket allows CORS, and the Avatar loads
// with crossOrigin, so the stand-in image must allow it too.
const LOGOS = /\/logo\/|assets\.foursight\.harshiyer\.in\/logos\//;
const CORS = { "Access-Control-Allow-Origin": "*" };

// 11:30 IST on a Wednesday, so the market reads as open.
const NOW = new Date("2026-12-09T06:00:00Z");
const NOW_S = Math.floor(NOW.getTime() / 1000);

/* ─── Fixtures ──────────────────────────────────────────────────────── */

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
  company("BHARTIARTL", "BHARTI AIRTEL LIMITED", 1580.6, 12.1),
  company("SUNPHARMA", "SUN PHARMACEUTICAL INDUSTRIES LIMITED", 1755.3, 11.0),
  company("NTPC", "NTPC LIMITED", 362.8, 2.1),
  company("TITAN", "TITAN COMPANY LIMITED", 3420.0, 18.5),
];
const LOSERS = [
  company("HDFCBANK", "HDFC BANK LIMITED", 1650.1, -22.3),
  company("TCS", "TATA CONSULTANCY SERVICES LIMITED", 3980.5, -41.0),
  company("LT", "LARSEN & TOUBRO LIMITED", 3555.0, -30.2),
  company("AXISBANK", "AXIS BANK LIMITED", 1120.4, -8.7),
  company("MARUTI", "MARUTI SUZUKI INDIA LIMITED", 12450.0, -95.0),
  company("ONGC", "OIL AND NATURAL GAS CORPORATION LIMITED", 265.2, -1.9),
  company("ASIANPAINT", "ASIAN PAINTS LIMITED", 2410.5, -20.4),
  company("KOTAKBANK", "KOTAK MAHINDRA BANK LIMITED", 1790.2, -12.8),
  company("POWERGRID", "POWER GRID CORPORATION OF INDIA LIMITED", 318.4, -2.2),
  company("ULTRACEMCO", "ULTRATECH CEMENT LIMITED", 11250.0, -64.0),
];
// The server sends as many movers as asked for: Explore asks for 8, each cap size has 10.
const take = (l, n, from = 0) => [...l.slice(from), ...l.slice(0, from)].slice(0, n);
const index = (value, ch) => ({ value, ltp: value, dayChange: ch, dayChangePerc: Math.round((ch / (value - ch)) * 10000) / 100 });
const iso = (minsAgo) => new Date(NOW.getTime() - minsAgo * 60000).toISOString();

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
  "/topmovers": () => ({ TOP_GAINERS: { items: take(GAINERS, 8) }, TOP_LOSERS: { items: take(LOSERS, 8) }, TOP_VOLUME: { items: take(GAINERS, 8, 3) } }),
  "/getTopMovers": () => {
    const caps = (l) => ({ LARGECAP: { items: take(l, 10) }, MIDCAP: { items: take(l, 10, 3) }, SMALLCAP: { items: take(l, 10, 6) } });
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
  // Signed in.
  "/auth/verifyToken": () => ({ valid: true }),
  "/auth/getAccountDetails": () => ({
    scrips: [
      { scrip: "RELIANCE", quantity: 4, buyPrice: 1400 },
      { scrip: "INFY", quantity: 10, buyPrice: 1800 },
      { scrip: "ITC", quantity: 25, buyPrice: 440 },
    ],
    orderBook: [
      { scrip: "RELIANCE", quantity: 4, price: 1400, type: "BUY", time: iso(3000) },
      { scrip: "INFY", quantity: 10, price: 1800, type: "BUY", time: iso(2000) },
      { scrip: "ITC", quantity: 25, price: 440, type: "BUY", time: iso(1000) },
    ],
    spentCash: 34600,
    remainingCash: 65400,
  }),
  "/transaction/getAccountProfit": () => ({
    overallProfit: 1612.5,
    profitArray: [
      { scrip: "RELIANCE", ltp: 1450.5, profit: 202, profitPerShare: 50.5, dayChange: 10.5, dayChangePerc: 0.73 },
      { scrip: "INFY", ltp: 1890.2, profit: 902, profitPerShare: 90.2, dayChange: 31.5, dayChangePerc: 1.69 },
      { scrip: "ITC", ltp: 455.3, profit: 382.5, profitPerShare: 15.3, dayChange: 6.2, dayChangePerc: 1.38 },
    ],
  }),
  "/getWatchList": () => ({
    0: { symbol: "TCS", ltp: 3980.5, dayChange: -41, dayChangePerc: -1.02 },
    1: { symbol: "SBIN", ltp: 812.9, dayChange: 9.8, dayChangePerc: 1.22 },
    2: { symbol: "WIPRO", ltp: 301.7, dayChange: 2.9, dayChangePerc: 0.97 },
  }),
  "/me/orders": () => ({
    orders: [
      { id: 3, symbol: "ITC", quantity: 25, pricePaise: 44000, side: "BUY", executedAt: iso(1000) },
      { id: 2, symbol: "INFY", quantity: 10, pricePaise: 180000, side: "BUY", executedAt: iso(2000) },
      { id: 1, symbol: "RELIANCE", quantity: 4, pricePaise: 140000, side: "BUY", executedAt: iso(3000) },
    ],
    nextBefore: null,
  }),
  "/me/pending": () => ({ orders: [], queueing: true }),
  "/me/connections": () => ({ apps: [], keys: [], limits: { keys: 5, apiOrdersPerDay: 200 } }),
  "/me/email": () => ({ productUpdates: true }),
  // The unsubscribe page, reached from an email's link.
  "/email/status": () => ({ productUpdates: true }),
  "/leaderboard": () => ({
    // A live board has far more than one page of traders, so the fake has 30: the podium,
    // a full first page and a "Show all" link, the same shape the skeleton stands in for.
    ready: true, span: "week", period: "W:2026-W51", startedAt: iso(3000), computedAt: iso(60), count: 30, medianPct: 1.2,
    rows: [
      { rank: 1, handle: "asha", name: "Asha K", returnPct: 4.81, pnlPaise: 1202500, trades: 12 },
      { rank: 2, handle: "tester", name: "Test Trader", returnPct: 1.2, pnlPaise: 300000, trades: 3 },
      { rank: 3, handle: "rohan", name: "Rohan", returnPct: -0.6, pnlPaise: -150000, trades: 5 },
      ...Array.from({ length: 27 }, (_, i) => ({ rank: i + 4, handle: `trader${i + 4}`, name: `Trader ${i + 4}`, returnPct: -0.7 - i * 0.1, pnlPaise: -160000 - i * 10000, trades: 2 + (i % 5) })),
    ],
  }),
  "/me/leaderboard": () => ({ ready: true, period: "W:2026-W51", count: 3, row: { rank: 2, handle: "tester", name: "Test Trader", returnPct: 1.2, pnlPaise: 300000, trades: 3 }, reason: null }),
  "/oauth/requests/test": () => ({
    app: { name: "Claude", domain: "claude.ai", verified: true, uri: null },
    redirectHost: "claude.ai", localApp: false, scopes: ["read", "trade"], decided: false, expiresAt: iso(-10),
  }),
  "/me/profile": () => ({
    displayName: "Test Trader",
    handle: "tester",
    email: "tester@example.com",
    avatar: "initials",
    photoUrl: null,
    signIn: { password: false, google: true },
    hideFromLeaderboards: false,
    handleChangeableFrom: null,
  }),
  // Explore's market map, the shape GET /api/v2/market/map answers with. Ten sectors, so a
  // phone shows its eight rows and the "Show all" button.
  "/market/map": () => {
    const s = (name, rows) => ({
      name,
      cap: rows.reduce((a, r) => a + r[1], 0),
      changePct: 0.4,
      stocks: rows.map(([symbol, cap, changePct]) => ({ symbol, name: symbol, cap, price: 1000, changePct })),
    });
    const sectors = [
      s("Financials", [["HDFCBANK", 1340000, 0.22], ["ICICIBANK", 980000, -0.8], ["SBIN", 720000, 1.4], ["KOTAKBANK", 360000, -1.9], ["AXISBANK", 350000, 2.6]]),
      s("IT", [["TCS", 1200000, -1.1], ["INFY", 650000, 1.5], ["HCLTECH", 450000, 0.4], ["WIPRO", 300000, -3.2]]),
      s("Oil & gas", [["RELIANCE", 1735000, -0.32], ["ONGC", 330000, -1.2]]),
      s("FMCG", [["HINDUNILVR", 560000, 0.1], ["ITC", 520000, 0.9]]),
      s("Telecom", [["BHARTIARTL", 1260000, -0.79]]),
      s("Auto", [["MARUTI", 400000, -0.7], ["M&M", 380000, 3.4]]),
      s("Healthcare", [["SUNPHARMA", 460000, 0.6]]),
      s("Capital goods", [["LT", 490000, -0.9]]),
      s("Power", [["NTPC", 350000, 0.3], ["POWERGRID", 290000, -0.5]]),
      s("Metals", [["TATASTEEL", 190000, 2.7]]),
    ].sort((a, b) => b.cap - a.cap);
    return { universe: 50, available: true, changePct: 0.1, sectors, missing: [], asOf: NOW.toISOString(), source: "groww" };
  },
  // The stock page's Filings tab, the shape GET /api/v2/market/filings answers with.
  "/market/filings": () => ({
    symbol: "RELIANCE",
    available: true,
    source: "nse",
    filings: [
      { id: "2", category: "Investor call", summary: "Schedule of meetings with analysts", time: iso(120), url: null },
      { id: "1", category: "Results", summary: "Financial results for the quarter", time: iso(30 * 1440), url: null },
    ],
  }),
  // The stock page's Shareholding tab, the shape GET /api/v2/market/shareholding answers with.
  "/market/shareholding": () => ({
    symbol: "RELIANCE",
    available: true,
    source: "nse",
    quarters: [
      { date: "2026-09-30", promoter: 50.11, fii: 19.07, dii: 19.61, mf: 9.86, others: 11.21, encumbered: 1.25 },
      { date: "2026-06-30", promoter: 50.11, fii: 19.42, dii: 19.09, mf: 9.4, others: 11.38, encumbered: 1.25 },
    ],
  }),
  // The stock page's Key stats in Overview, the shape GET /api/v2/market/company answers with.
  "/market/company": () => ({
    symbol: "RELIANCE",
    available: true,
    industry: "Refineries & Marketing",
    index: "Nifty 50",
    lotSize: 500,
    shares: 13532472634,
    ttmEps: 51.2,
    dividendsPastYear: 5.5,
    upcoming: [{ date: "2027-01-16", kind: "results", label: "Results" }],
    source: "nse",
  }),
  // The stock page's Financials tab, the shape GET /api/v2/market/financials answers with.
  "/market/financials": () => ({
    symbol: "RELIANCE",
    available: true,
    basis: "consolidated",
    bank: false,
    quarters: [
      { end: "2026-09-30", revenue: 258027, profit: 18165, eps: 13.43 },
      { end: "2026-06-30", revenue: 248660, profit: 26994, eps: 19.95 },
      { end: "2026-03-31", revenue: 261388, profit: 19407, eps: 14.34 },
      { end: "2025-12-31", revenue: 243865, profit: 18540, eps: 13.7 },
      { end: "2025-09-30", revenue: 235481, profit: 16563, eps: 12.24 },
    ],
    actions: [
      { exDate: "2027-01-20", kind: "dividend", label: "Interim dividend", amount: 6 },
      { exDate: "2026-08-14", kind: "dividend", label: "Final dividend", amount: 5.5 },
      { exDate: "2024-10-28", kind: "bonus", label: "Bonus 1:1", amount: null },
    ],
    source: "nse",
  }),
  // The stock page's Peers in Overview, the shape GET /api/v2/market/peers answers with.
  "/market/peers": () => ({
    symbol: "INFY",
    available: true,
    group: "Nifty IT",
    peers: [
      { symbol: "TCS", name: "Tata Consultancy Services Limited" },
      { symbol: "WIPRO", name: "Wipro Limited" },
      { symbol: "HCLTECH", name: "HCL Technologies Limited" },
      { symbol: "TECHM", name: "Tech Mahindra Limited" },
      { symbol: "LTM", name: "LTIMindtree Limited" },
      { symbol: "COFORGE", name: "Coforge Limited" },
    ],
    source: "nse",
  }),
  // Peers' prices, the shape GET /api/v2/market/quotes?symbols=… answers with.
  "/market/quotes": () => ({
    quotes: Object.fromEntries(
      [
        ["TCS", 3980.5, -41],
        ["WIPRO", 301.7, 2.9],
        ["HCLTECH", 1712, 14.4],
        ["TECHM", 1645.3, 8.2],
        ["LTM", 6120.4, -22.6],
        ["COFORGE", 1904.8, 31.1],
      ].map(([s, p, ch]) => [s, { price: p, prevClose: p - ch, open: p - ch, high: p + 5, low: p - 5, change: ch, changePct: Math.round((ch / (p - ch)) * 10000) / 100, volume: 100000, asOf: NOW.toISOString() }]),
    ),
    missing: [],
  }),
  // The Delivery cell in Key stats, the shape GET /api/v2/market/delivery answers with.
  "/market/delivery": () => ({
    symbol: "INFY",
    available: true,
    delivery: { date: "2026-12-11", percent: 70.66, delivered: 4521337, traded: 6398722 },
    source: "nse",
  }),
  // The stock page's Shareholding tab, below the pattern: GET /api/v2/market/insider and /market/deals.
  "/market/insider": () => ({
    symbol: "INFY",
    available: true,
    trades: [
      { date: "2026-12-04", name: "Meera Pillai", category: "Promoter Group", action: "sell", mode: "Market Sale", shares: 850000, value: 1610000000, holdingAfter: 0.58 },
      { date: "2026-11-20", name: "Vikram Shah", category: "Employees/Designated Employees", action: "buy", mode: "ESOP", shares: 12400, value: 23300000, holdingAfter: 0.01 },
      { date: "2026-10-28", name: "Arun Rao", category: "Promoters", action: "pledge", mode: null, shares: 200000, value: null, holdingAfter: 0.29 },
    ],
    source: "nse",
  }),
  "/market/deals": () => ({
    symbol: "INFY",
    available: true,
    date: "2026-12-11",
    deals: [
      { kind: "block", side: "buy", client: "NORTHGATE MUTUAL FUND", shares: 1250000, price: 1885.4 },
      { kind: "bulk", side: "sell", client: "BLUE HARBOUR CAPITAL PTE - ODI", shares: 640000, price: 1891.25 },
    ],
    source: "nse",
  }),
  "/market/indices": () => ({
    indices: [
      ["NIFTY", 24850.2, 120.4],
      ["SENSEX", 81520.4, 402.9],
      ["BANKNIFTY", 53210.7, -210.3],
      ["FINNIFTY", 23980.1, 40.2],
      ["NIFTYMIDSELECT", 12890.5, 15.6],
    ].map(([id, v, ch]) => ({
      id,
      quote: { price: v, prevClose: v - ch, open: v - ch / 2, high: v + 40, low: v - ch - 40, change: ch, changePct: (ch / (v - ch)) * 100 },
    })),
  }),
};

// [time ms, open, high, low, close, volume] rows, as /market/indices/:id/candles answers.
const indexCandles = (n, stepS, base) => ({
  candles: wave(n, stepS, base).map(([t, c]) => [t * 1000, c, c + 5, c - 5, c, 0]),
});
const RANGE_STEP = { "1D": [75, 300], "1W": [80, 3600], "1M": [90, 8 * 3600], "1Y": [120, 3 * 86400] };

const lookup = (pathname, search = "") => {
  const path = pathname.replace(/^\/api\/v[12]/, "");
  if (/^\/market\/indices\/[A-Z]+\/candles$/.test(path)) {
    const [n, step] = RANGE_STEP[new URLSearchParams(search).get("range")] ?? RANGE_STEP["1D"];
    return () => indexCandles(n, step, 24800);
  }
  return API[path];
};

/* ─── Fake backend for the server side ─────────────────────────────── */

if (process.argv[2] === "serve") {
  http
    .createServer((req, res) => {
      const url = new URL(req.url, "http://x");
      const make = lookup(url.pathname, url.search);
      res.writeHead(make ? 200 : 404, {
        "content-type": "application/json",
        "access-control-allow-origin": "*",
        "access-control-allow-headers": "*",
      });
      res.end(JSON.stringify(make ? make() : { message: "not in the load-check fixtures" }));
    })
    .listen(4010, "127.0.0.1", () => console.log("fake backend on http://127.0.0.1:4010"));
} else if (process.argv[2] === "motion") {
  await motion();
} else {
  await run();
}

/* ─── The check ─────────────────────────────────────────────────────── */

async function run() {
  const { chromium } = await import("playwright");
  const BASE = process.argv[2] || "http://localhost:3000";
  const OUT = process.argv[3] || "load-check";
  fs.mkdirSync(OUT, { recursive: true });

  const PUBLIC = [
    ["landing", "/"],
    ["explore", "/stocks"],
    ["topmovers", "/topmovers"],
    ["stock", "/stocks/RELIANCE"],
    ["index", "/indices/nifty-50"],
    ["search", "/search"],
    ["login", "/login"],
    ["signup", "/signup"],
    ["credits", "/credits"],
    ["terms", "/terms"],
    ["privacy", "/privacy"],
    ["agents", "/agents"],
    // ["leaderboard", "/leaderboard"], // paused while LEADERBOARD is false (app/lib/features.ts)
    ["connect", "/connect?request=test"],
    ["unsubscribe", "/unsubscribe?u=1&t=test"],
    ["portfolio", "/portfolio"],
    ["watchlist", "/watchlist"],
    ["not-found", "/not-a-page"],
  ];
  const PRIVATE = [
    ["home", "/dashboard"],
    ["portfolio", "/portfolio"],
    ["orders", "/portfolio/orders"],
    ["watchlist", "/watchlist"],
    ["explore", "/stocks"],
    ["topmovers", "/topmovers"],
    ["stock", "/stocks/RELIANCE"],
    ["index", "/indices/nifty-50"],
    ["search", "/search"],
    ["credits", "/credits"],
    ["terms", "/terms"],
    ["privacy", "/privacy"],
    ["agents", "/agents"],
    // ["leaderboard", "/leaderboard"], // paused while LEADERBOARD is false (app/lib/features.ts)
    ["connect", "/connect?request=test"],
    ["settings", "/settings"],
  ];
  const SIZES = (process.env.SIZES ?? "390x844,1440x900,1920x1080").split(",").map((s) => s.split("x").map(Number));
  const THEMES = (process.env.THEMES ?? "light,dark").split(",");
  const ONLY = process.env.PAGES ? new Set(process.env.PAGES.split(",")) : null;
  // Pages loading side by side per screen size. The CI shards use 3 (one size, one theme,
  // three pages at a time), the same load on the runner as three sizes one page at a time.
  const WORKERS = Math.max(1, Number(process.env.WORKERS ?? 1));

  const b64url = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const TOKEN = `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({ username: "tester", clientID: "c-test", email: "tester@example.com", exp: 4102444800 })}.sig`;
  const host = new URL(BASE).hostname;
  const SESSION = ["token", "clientID", "username", "email"].map((name, i) => ({
    name,
    value: [TOKEN, "c-test", "tester", "tester@example.com"][i],
    domain: host,
    path: "/",
    sameSite: "Lax",
  }));

  // Runs in the page before anything else: records layout shifts and the wrong sign-in state.
  const WATCH = ({ signedIn }) => {
    const w = (window.__load = { shifts: [], wrong: [] });
    const name = (n) => {
      if (!n || n.nodeType !== 1) return n?.nodeName ?? "?";
      const cls = String(n.className?.baseVal ?? n.className ?? "").split(/\s+/).filter(Boolean).slice(0, 4).join(".");
      const text = (n.innerText || n.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 40);
      return `${n.tagName.toLowerCase()}${cls ? "." + cls : ""}${text ? ` «${text}»` : ""}`;
    };
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.hadRecentInput) continue;
        w.shifts.push({
          t: Math.round(e.startTime),
          value: e.value,
          sources: (e.sources ?? []).map((s) => ({
            node: name(s.node),
            from: [s.previousRect.x, s.previousRect.y, s.previousRect.width, s.previousRect.height].map(Math.round),
            to: [s.currentRect.x, s.currentRect.y, s.currentRect.width, s.currentRect.height].map(Math.round),
          })),
        });
      }
    }).observe({ type: "layout-shift", buffered: true });
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      for (let p = el; p; p = p.parentElement) {
        const cs = getComputedStyle(p);
        if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
        if (p.getAttribute?.("aria-hidden") === "true" || p.hasAttribute?.("data-closed")) return false;
      }
      return true;
    };
    const seen = new Set();
    let headChecked = false;
    const look = () => {
      if (!document.body) return;
      // The inline <head> script must have set the sign-in state before the body is drawn.
      if (!headChecked) {
        headChecked = true;
        const want = signedIn ? "in" : "out";
        const got = document.documentElement.getAttribute("data-auth");
        if (got !== want) w.wrong.push({ t: Math.round(performance.now()), el: `html data-auth="${got}" before first paint, wanted "${want}"` });
      }
      const els = signedIn
        ? [...document.querySelectorAll('header a[href="/login"], header a[href="/signup"]'), ...[...document.querySelectorAll("h1,h2,h3,p")].filter((e) => /^Sign in to see this$/.test(e.textContent?.trim() ?? ""))]
        : [...document.querySelectorAll('header [aria-label="Account"], nav.tab-bar')];
      for (const el of els) {
        const k = name(el);
        if (!seen.has(k) && visible(el)) {
          seen.add(k);
          w.wrong.push({ t: Math.round(performance.now()), el: k });
        }
      }
    };
    const start = performance.now();
    const tick = () => {
      look();
      if (performance.now() - start < 6000) requestAnimationFrame(tick);
    };
    new MutationObserver(look).observe(document, { childList: true, subtree: true });
    requestAnimationFrame(tick);
  };

  // Runs in the settled page: pairs of visible controls whose boxes overlap, which a
  // broken layout shows (a Save button sliding out of its field onto the next line, say).
  // Not counted, since they overlap on purpose: nested controls, controls that ignore the
  // pointer, anything in a fixed or sticky bar (content scrolls under it), slivers under a
  // quarter of the smaller control, and a control
  // positioned over another one (like a remove button over a row link), unless one of the
  // two is a text field.
  const OVERLAPS = () => {
    const sel = "a[href],button,input:not([type=hidden]),select,textarea,[role=switch],[role=radio],[role=tab]";
    const name = (n) => {
      const cls = String(n.className?.baseVal ?? n.className ?? "").split(/\s+/).filter(Boolean).slice(0, 3).join(".");
      const text = (n.innerText || n.getAttribute("aria-label") || n.getAttribute("placeholder") || n.id || "").trim().replace(/\s+/g, " ").slice(0, 30);
      return `${n.tagName.toLowerCase()}${cls ? "." + cls : ""}${text ? ` «${text}»` : ""}`;
    };
    const shown = (el) => {
      for (let p = el; p; p = p.parentElement) {
        const cs = getComputedStyle(p);
        // A disabled control ignores the pointer but is still on screen, so it still counts.
        if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
        if (cs.pointerEvents === "none" && !(p === el && el.disabled)) return false;
        if (cs.position === "fixed" || cs.position === "sticky") return false;
        if (p.getAttribute?.("aria-hidden") === "true" || p.hasAttribute?.("data-closed") || p.hasAttribute?.("inert")) return false;
      }
      return true;
    };
    const isField = (el) => el.matches("input,select,textarea");
    // Positioned out of the flow somewhere between the element and `stop`.
    const floats = (el, stop) => {
      for (let p = el; p && p !== stop; p = p.parentElement) if (getComputedStyle(p).position === "absolute") return true;
      return false;
    };
    const common = (a, b) => {
      for (let p = a.parentElement; p; p = p.parentElement) if (p.contains(b)) return p;
      return document.body;
    };
    const els = [...document.querySelectorAll(sel)]
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ el, r }) => r.width > 2 && r.height > 2 && shown(el));
    const out = [];
    for (let i = 0; i < els.length; i++) {
      for (let j = i + 1; j < els.length; j++) {
        const a = els[i], b = els[j];
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        // A sliver (a row's hover padding running under a button) isn't a broken layout:
        // count only overlaps that cover at least a quarter of the smaller control.
        if (w <= 2 || h <= 2) continue;
        if (w * h < 0.25 * Math.min(a.r.width * a.r.height, b.r.width * b.r.height)) continue;
        const stop = common(a.el, b.el);
        if (!isField(a.el) && !isField(b.el) && (floats(a.el, stop) || floats(b.el, stop))) continue;
        out.push(`${name(a.el)} overlaps ${name(b.el)}`);
      }
    }
    // A control that sticks out of the nearest box drawn around it (a background or a
    // border), like a Save button that drops below its rounded field. Boxes that clip or
    // scroll their content are skipped, since what sticks out there is cut off or scrolls.
    const drawn = (cs) =>
      !/rgba\(\d+, \d+, \d+, 0\)|transparent/.test(cs.backgroundColor) ||
      cs.backgroundImage !== "none" ||
      ["Top", "Right", "Bottom", "Left"].some((k) => parseFloat(cs[`border${k}Width`]) > 0 && cs[`border${k}Style`] !== "none");
    for (const { el, r } of els) {
      for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
        const cs = getComputedStyle(p);
        if (/(hidden|auto|scroll|clip)/.test(cs.overflow + cs.overflowX + cs.overflowY)) break;
        if (!drawn(cs)) continue;
        const b = p.getBoundingClientRect();
        if (r.left < b.left - 2 || r.right > b.right + 2 || r.top < b.top - 2 || r.bottom > b.bottom + 2) out.push(`${name(el)} sticks out of ${name(p)}`);
        break;
      }
    }
    // An element whose class pins it in place (absolute, fixed, sticky) that some other
    // style has put back in the normal flow. That's how the Settings Save buttons fell out
    // of their fields: an unlayered `.hit { position: relative }` beat Tailwind's `absolute`.
    for (const el of document.querySelectorAll(".absolute,.fixed,.sticky")) {
      const want = ["absolute", "fixed", "sticky"].find((c) => el.classList.contains(c));
      const got = getComputedStyle(el).position;
      if (got !== want && !(want === "absolute" && got === "fixed") && el.getClientRects().length) out.push(`${name(el)} is meant to be ${want} but is ${got}`);
    }
    return out.slice(0, 10);
  };

  // Runs in the settled page: every hover or press background must be the shared rounded
  // row highlight (.row-hover) or sit on something fully round (a button, an icon, a tab).
  // Reads the hover and press rules from the page's stylesheets, so it finds every element
  // they would light up without moving the mouse, closed menus included. Then checks that
  // no box that clips its content cuts the side off a .row-hover.
  const HIGHLIGHTS = () => {
    const name = (n) => {
      const cls = String(n.className?.baseVal ?? n.className ?? "").split(/\s+/).filter(Boolean).slice(0, 4).join(".");
      const text = (n.innerText || n.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 30);
      return `${n.tagName.toLowerCase()}${cls ? "." + cls : ""}${text ? ` «${text}»` : ""}`;
    };
    // A background that draws nothing: transparent, or a colour at zero opacity.
    const clear = (v) => !v || /^(transparent|inherit|initial|unset|none)$/.test(v.trim()) || /[/,]\s*0\)$/.test(v.trim());
    const rules = [];
    const walk = (list) => {
      for (const r of list) {
        if (r instanceof CSSStyleRule) {
          if (/:(hover|active)/.test(r.selectorText)) {
            const bg = r.style.getPropertyValue("background-color") || r.style.getPropertyValue("background");
            if (!clear(bg)) rules.push(r.selectorText);
          }
          if (r.cssRules?.length) walk(r.cssRules);
        } else if (r.cssRules) walk(r.cssRules);
      }
    };
    for (const sheet of document.styleSheets) {
      try {
        walk(sheet.cssRules);
      } catch {}
    }
    const out = new Set();
    const seen = new Set();
    for (const text of rules) {
      for (const one of text.split(",")) {
        const base = one.replace(/:(hover|active)/g, "").trim() || "*";
        let els = [];
        try {
          els = document.querySelectorAll(base);
        } catch {
          continue;
        }
        for (const el of els) {
          if (seen.has(el) || !el.getClientRects().length) continue;
          seen.add(el);
          if (el.classList.contains("row-hover")) continue;
          const r = el.getBoundingClientRect();
          const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
          if (radius >= Math.min(r.width, r.height) / 2 - 1) continue;
          out.add(`${name(el)} has a hover or press background that isn't the shared row highlight (.row-hover) or fully round`);
        }
      }
    }
    for (const el of document.querySelectorAll(".row-hover")) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const cs = getComputedStyle(p);
        // Inside a sideways scroller (the index cards on phones), part of a row out of view
        // is scrolled away, not cut off.
        if (/(auto|scroll)/.test(cs.overflowX)) break;
        if (!/(hidden|clip)/.test(cs.overflowX)) continue;
        const b = p.getBoundingClientRect();
        const left = b.left + (parseFloat(cs.borderLeftWidth) || 0);
        const right = b.right - (parseFloat(cs.borderRightWidth) || 0);
        // Wholly outside is a closed or scrolled-away row, not a cut corner.
        if (r.right <= left || r.left >= right) break;
        if (r.left < left - 0.5 || r.right > right + 0.5) out.add(`${name(el)} has its highlight cut off at the side by ${name(p)} (give the clipping box .row-bleed)`);
        break;
      }
    }
    return [...out].slice(0, 10);
  };

  const TINY_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const browser = await chromium.launch();
  const rows = [];
  // One worker per screen size, side by side.
  await Promise.all(SIZES.map(([w, h]) => runSize(w, h)));
  // Runs in the settled page at the 1440 size, in both themes (a mouse is what hovers):
  // rests the pointer on each chart, sweeps it across, then moves it away, and fails if
  // anything on the page moved up or down meanwhile, like the line under the landing price
  // that lost its "today" on hover and pulled the page up 1px. It compares where every
  // element sits rather than reading layout-shift entries, because Chrome leaves moves
  // under 3px out of those. Tooltips and crosshairs that follow the pointer sit out of the
  // flow (absolute or fixed) and are skipped, and so is anything inside the chart itself.
  // A handful of charts per page and short waits keep it to about a second a page.
  async function hoverShifts(page) {
    const targets = await page
      .evaluate(() => {
        const hidden = (el) => {
          const cs = getComputedStyle(el);
          return cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0 || el.getAttribute("aria-hidden") === "true" || el.hasAttribute("inert");
        };
        const shown = (el) => {
          for (let p = el; p; p = p.parentElement) if (hidden(p)) return false;
          return true;
        };
        const charts = [];
        for (const el of document.querySelectorAll("svg, canvas")) {
          if (el.parentElement?.closest("svg")) continue;
          const r = el.getBoundingClientRect();
          if (r.width < 200 || r.height < 80 || !shown(el)) continue;
          charts.push(el);
          if (charts.length >= 4) break;
        }
        // Every element in the flow, outside any chart and any out-of-flow box.
        const els = [];
        const walk = (el) => {
          if (hidden(el)) return;
          const tag = el.tagName.toLowerCase();
          if (tag === "svg" || tag === "canvas" || tag === "script" || tag === "style") return;
          if (/absolute|fixed|sticky/.test(getComputedStyle(el).position)) return;
          if (el.getClientRects().length) els.push(el);
          for (const c of el.children) walk(c);
        };
        walk(document.body);
        window.__hover = { charts, els };
        return charts.length;
      })
      .catch(() => 0);
    if (!targets) return [];
    const snap = () =>
      page
        .evaluate(() =>
          // An element the hover took out (like the "today" that hovering hides) has no place to compare.
          window.__hover.els.map((el) => (el.isConnected && el.getClientRects().length ? Math.round((el.getBoundingClientRect().top + window.scrollY) * 2) / 2 : null)),
        )
        .catch(() => null);
    const out = new Set();
    const compare = async (before, when) => {
      const now = await snap();
      if (!before || !now) return;
      const moved = await page.evaluate(
        ({ before, now }) => {
          const name = (n) => {
            const cls = String(n.className?.baseVal ?? n.className ?? "").split(/\s+/).filter(Boolean).slice(0, 4).join(".");
            const text = (n.innerText || n.getAttribute?.("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 40);
            return `${n.tagName.toLowerCase()}${cls ? "." + cls : ""}${text ? ` «${text}»` : ""}`;
          };
          const els = window.__hover.els;
          const out = [];
          for (let i = 0; i < els.length && out.length < 3; i++) {
            if (now[i] === null || before[i] === null || Math.abs(now[i] - before[i]) < 0.5) continue;
            // Report the outermost element that moved, not each of its children.
            if (out.length && els[out[out.length - 1].i].contains(els[i])) continue;
            out.push({ i, s: `${name(els[i])} moved ${now[i] - before[i] > 0 ? "down" : "up"} ${Math.abs(now[i] - before[i])}px` });
          }
          return out.map((x) => x.s);
        },
        { before, now },
      );
      for (const m of moved) out.add(`${m} ${when}`);
    };
    for (let i = 0; i < targets; i++) {
      const box = await page
        .evaluate((i) => {
          const el = window.__hover.charts[i];
          el.scrollIntoView({ block: "center" });
          const r = el.getBoundingClientRect();
          return { x: r.left, y: r.top, w: r.width, h: r.height };
        }, i)
        .catch(() => null);
      if (!box) continue;
      await page.mouse.move(1, 1);
      await page.waitForTimeout(150);
      const before = await snap();
      const y = box.y + box.h / 2;
      await page.mouse.move(box.x + box.w * 0.5, y);
      await page.waitForTimeout(150);
      await page.mouse.move(box.x + box.w * 0.2, y, { steps: 4 });
      await page.mouse.move(box.x + box.w * 0.8, y, { steps: 6 });
      await page.waitForTimeout(150);
      await compare(before, "while hovering a chart");
      await page.mouse.move(1, 1);
      await page.waitForTimeout(200);
      await compare(before, "after leaving a chart");
    }
    await page.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
    return [...out].slice(0, 5);
  }

  async function runSize(w, h) {
  const jobs = [];
  for (const signedIn of [false, true])
    for (const [key, path] of signedIn ? PRIVATE : PUBLIC)
      if (!ONLY || ONLY.has(key)) for (const theme of THEMES) jobs.push({ signedIn, key, path, theme });
  // WORKERS pages load side by side at this size, each in its own browser context.
  await Promise.all(Array.from({ length: WORKERS }, () => worker()));
  async function worker() {
    for (let job; (job = jobs.shift()); ) {
      const { signedIn, key, path, theme } = job;
      {
        {
          const tag = `${signedIn ? "in" : "out"}-${key}-${w}-${theme}`;
          const ctx = await browser.newContext({
            viewport: { width: w, height: h },
            deviceScaleFactor: 1,
            isMobile: w < 768,
            hasTouch: w < 1024,
            colorScheme: theme,
            timezoneId: "Asia/Kolkata",
            locale: "en-IN",
          });
          if (signedIn) await ctx.addCookies(SESSION);
          // next-themes reads its choice from localStorage; set it so both themes are really tested.
          await ctx.addInitScript((t) => {
            try {
              localStorage.setItem("theme", t);
            } catch {}
          }, theme);
          await ctx.addInitScript(WATCH, { signedIn });
          const page = await ctx.newPage();
          await page.clock.setFixedTime(NOW);
          await page.route(/\/api\/v[12]\//, async (route) => {
            const url = new URL(route.request().url());
            const make = lookup(url.pathname, url.search);
            await sleep(API_DELAY);
            if (!make) return route.fulfill({ status: 404, contentType: "application/json", body: "{}" }).catch(() => {});
            await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(make()) }).catch(() => {});
          });
          await page.route(LOGOS, async (route) => {
            await sleep(LOGO_DELAY);
            await route.fulfill({ status: 200, contentType: "image/png", headers: CORS, body: TINY_PNG }).catch(() => {});
          });
          await page.route(/\.woff2(\?|$)/, async (route) => {
            await sleep(FONT_DELAY);
            await route.continue().catch(() => {});
          });
          await page.route(/\/_vercel\/|google\.com|gstatic\.com|challenges\.cloudflare\.com/, (r) => r.abort());

          let early = null;
          try {
            // Signed in, measure a return visit, as people use the app: fonts are cached, and
            // blocks whose size depends on the account (holdings, orders) know last visit's size
            // (see app/components/ds/Hold.tsx). Signed out, measure a first visit.
            if (signedIn) {
              await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 45000 }).catch(() => {});
              await page.waitForTimeout(1500);
            }
            await page.goto(BASE + path, { waitUntil: "commit", timeout: 45000 });
            await page.waitForLoadState("domcontentloaded");
            early = await page.screenshot().catch(() => null);
            await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
          } catch (e) {
            console.log(`${tag}: couldn't load (${e.message.split("\n")[0]})`);
          }
          await page.waitForTimeout(2500);
          const result = await page.evaluate(() => window.__load).catch(() => ({ shifts: [], wrong: [] }));
          result.overlaps = await page.evaluate(OVERLAPS).catch(() => []);
          result.highlights = await page.evaluate(HIGHLIGHTS).catch(() => []);
          result.hover = w >= 1024 && w < 1600 ? await hoverShifts(page) : [];
          const cls = result.shifts.reduce((s, e) => s + e.value, 0);
          const failed = cls > LIMIT || result.wrong.length > 0 || result.overlaps.length > 0 || result.highlights.length > 0 || result.hover.length > 0;
          if (failed || process.env.SHOTS === "1") {
            if (early) fs.writeFileSync(`${OUT}/${tag}-1-first.png`, early);
            await page.screenshot({ path: `${OUT}/${tag}-2-settled.png` }).catch(() => {});
          }
          rows.push({ tag, cls, ...result, failed });
          await ctx.close();
        }
      }
    }
  }
  }
  await browser.close();
  rows.sort((a, b) => a.tag.localeCompare(b.tag, "en", { numeric: true }));

  fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(rows, null, 1));
  const bad = rows.filter((r) => r.failed);
  const lines = [`${rows.length} page loads, ${bad.length} failed (CLS limit ${LIMIT})`, ""];
  for (const r of bad) {
    lines.push(`FAIL ${r.tag}  CLS ${r.cls.toFixed(4)}`);
    for (const x of r.wrong) lines.push(`  wrong sign-in state at ${x.t}ms: ${x.el}`);
    for (const x of r.overlaps) lines.push(`  broken layout: ${x}`);
    for (const x of r.highlights) lines.push(`  square highlight: ${x}`);
    for (const x of r.hover ?? []) lines.push(`  moves on hover: ${x}`);
    for (const s of [...r.shifts].sort((a, b) => b.value - a.value).slice(0, 4)) {
      lines.push(`  shift ${s.value.toFixed(4)} at ${s.t}ms`);
      for (const src of s.sources.slice(0, 3)) lines.push(`    ${src.node}  ${src.from.join(",")} → ${src.to.join(",")}`);
    }
  }
  lines.push("", "All loads:");
  for (const r of rows) lines.push(`${r.failed ? "FAIL" : "ok  "} ${r.tag.padEnd(34)} CLS ${r.cls.toFixed(4)}${r.wrong.length ? `  wrong state: ${r.wrong.map((x) => x.el).join("; ")}` : ""}${r.overlaps.length ? `  layout problems: ${r.overlaps.length}` : ""}${r.highlights.length ? `  square highlights: ${r.highlights.length}` : ""}${r.hover?.length ? `  moves on hover: ${r.hover.length}` : ""}`);
  console.log(lines.join("\n"));
  if (bad.length && process.env.REPORT_ONLY !== "1") process.exit(1);
  if (rows.some((r) => r.overlaps.length || r.highlights.length || r.hover?.length)) {
    console.log("\nOverlapping controls, square highlights and moving on hover fail the check even in report-only mode.");
    process.exit(1);
  }
}

/* ─── Tab bar motion ────────────────────────────────────────────────── */
//
// Steps the phone tab bar through each of its movements one frame (1/60 s) at a time:
// sliding to another tab, shrinking on scroll down and growing back on scroll up. Every
// transition is paused and moved by hand, so each frame is exactly what a 60 Hz phone draws.
// It fails when:
//   - anything but transform, opacity or colour animates (those make the browser lay the page
//     out or redraw the blur on every frame, which is where stutter comes from),
//   - the pill or the capsule jumps, goes back on itself or overshoots between two frames,
//   - the page's height changes when the bar shrinks (the content would move),
//   - the glass blur is missing on any frame,
//   - at any phone width the bar leaves the screen, a label is cut off, a tab is under 44px,
//     or the end of the page sits under the bar.
// It also plays each movement in real time with the CPU slowed 4x and reports the longest
// frame (report only: shared CI machines vary).
// Writes every frame, a strip per movement and index.html to <outDir>. Exits 1 on failure.
async function motion() {
  const { chromium } = await import("playwright");
  const BASE = process.argv[3] || "http://localhost:3000";
  const OUT = process.argv[4] || "tab-bar-motion";
  fs.mkdirSync(OUT, { recursive: true });
  const b64url = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const TOKEN = `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({ username: "tester", clientID: "c-test", email: "tester@example.com", exp: 4102444800 })}.sig`;
  const host = new URL(BASE).hostname;
  const SESSION = ["token", "clientID", "username", "email"].map((name, i) => ({
    name,
    value: [TOKEN, "c-test", "tester", "tester@example.com"][i],
    domain: host,
    path: "/",
    sameSite: "Lax",
  }));
  const FRAME = 1000 / 60;
  const ALLOWED = new Set(["transform", "opacity", "color"]);
  const fails = [];
  const notes = [];
  const strips = [];
  const fail = (m) => fails.push(m);

  const browser = await chromium.launch();
  const open = async (w, h, theme) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "en-IN" });
    await ctx.addCookies(SESSION);
    await ctx.addInitScript((t) => {
      try {
        localStorage.setItem("theme", t);
      } catch {}
      // Waits for the tab bar's next transitions, pauses them at their start, and keeps them.
      window.__catchBar = () =>
        new Promise((done) => {
          const t0 = performance.now();
          const tick = () => {
            const nav = document.querySelector("nav.tab-bar");
            const list = nav ? nav.getAnimations({ subtree: true }) : [];
            if (list.length) {
              list.forEach((a) => a.pause());
              list.forEach((a) => (a.currentTime = 0));
              window.__bar = list;
              done(
                list.map((a) => ({
                  prop: a.transitionProperty ?? "(not a transition)",
                  on: String(a.effect.target.className?.baseVal ?? a.effect.target.className ?? a.effect.target.tagName).slice(0, 40),
                  ms: a.effect.getComputedTiming().endTime,
                }))
              );
            } else if (performance.now() - t0 > 4000) done(null);
            else requestAnimationFrame(tick);
          };
          tick();
        });
    }, theme);
    const page = await ctx.newPage();
    await page.clock.setFixedTime(NOW);
    await page.route(/\/api\/v[12]\//, async (route) => {
      const url = new URL(route.request().url());
      const make = lookup(url.pathname, url.search);
      if (!make) return route.fulfill({ status: 404, contentType: "application/json", body: "{}" }).catch(() => {});
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(make()) }).catch(() => {});
    });
    await page.route(LOGOS, (route) => route.fulfill({ status: 200, contentType: "image/png", headers: CORS, body: TINY_PNG }).catch(() => {}));
    await page.route(/\/_vercel\/|google\.com|gstatic\.com|challenges\.cloudflare\.com/, (r) => r.abort());
    return { ctx, page };
  };
  const TINY_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
  const settle = async (page) => {
    await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(600);
  };
  // What each frame is measured by.
  const measure = () => {
    const nav = document.querySelector("nav.tab-bar");
    const pill = nav.querySelector(".tab-bar-pill span");
    const r = nav.getBoundingClientRect();
    const p = pill ? pill.getBoundingClientRect() : null;
    const cs = getComputedStyle(nav);
    const label = nav.querySelector(".tab-bar-label");
    return {
      nav: { x: r.x, y: r.y, w: r.width, h: r.height },
      pill: p ? { x: p.x, w: p.width } : null,
      blur: cs.backdropFilter || cs.webkitBackdropFilter || "none",
      label: Number(getComputedStyle(label).opacity),
      docH: document.documentElement.scrollHeight,
    };
  };

  // Steps the caught transitions frame by frame, screenshotting the bottom of the screen.
  const film = async (page, name, w, h, before) => {
    const anims = await page.evaluate(() => window.__p);
    if (!anims) {
      fail(`${name}: nothing moved (no transition started within 4s)`);
      return null;
    }
    for (const a of anims) if (!ALLOWED.has(a.prop)) fail(`${name}: "${a.prop}" animates on ${a.on}; only transform, opacity and colour may`);
    const total = Math.max(...anims.map((a) => a.ms));
    const frames = [];
    const n = Math.ceil(total / FRAME);
    for (let i = 0; i <= n; i++) {
      const t = Math.min(i * FRAME, total);
      await page.evaluate((t) => {
        for (const a of window.__bar) a.currentTime = Math.min(t, a.effect.getComputedTiming().endTime);
      }, t);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const m = await page.evaluate(measure);
      const file = `${name}-${String(i).padStart(2, "0")}.png`;
      await page.screenshot({ path: `${OUT}/${file}`, clip: { x: 0, y: h - 120, width: w, height: 120 } });
      frames.push({ i, t: Math.round(t), file, ...m });
    }
    await page.evaluate(() => window.__bar.forEach((a) => a.finish()));
    for (const f of frames) if (!f.blur || f.blur === "none") fail(`${name}: no blur behind the glass at frame ${f.i}`);
    if (before.docH != null) for (const f of frames) if (f.docH !== before.docH) fail(`${name}: page height changed ${before.docH} → ${f.docH} at frame ${f.i}, so the content moved`);
    strips.push({ name, total: Math.round(total), frames });
    return frames;
  };
  // A value that should move one way only and stop at `end`, never past it.
  const oneWay = (name, what, vals, end) => {
    const dir = Math.sign(end - vals[0]);
    if (!dir) return;
    for (let i = 1; i < vals.length; i++) {
      const d = (vals[i] - vals[i - 1]) * dir;
      if (d < -0.25) fail(`${name}: ${what} went back ${Math.abs(d).toFixed(2)}px at frame ${i}`);
      if ((vals[i] - end) * dir > 0.5) fail(`${name}: ${what} overshot its end by ${((vals[i] - end) * dir).toFixed(2)}px at frame ${i}`);
    }
    if (Math.abs(vals.at(-1) - end) > 0.5) fail(`${name}: ${what} ended at ${vals.at(-1).toFixed(2)}, not ${end.toFixed(2)}`);
    // The biggest step should be no more than ~4x the average one: a smooth ease, not a jump.
    const steps = vals.slice(1).map((v, i) => Math.abs(v - vals[i]));
    const avg = Math.abs(end - vals[0]) / steps.length;
    const big = Math.max(...steps);
    if (big > avg * 4.5) fail(`${name}: ${what} jumped ${big.toFixed(1)}px in one frame (average ${avg.toFixed(1)}px)`);
  };
  // Plays a movement in real time with the CPU slowed, timing every frame.
  const realTime = async (page, name, act) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.evaluate(() => {
      window.__gaps = [];
      let last = performance.now();
      const end = last + 700;
      const tick = (now) => {
        window.__gaps.push(now - last);
        last = now;
        if (now < end) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await act();
    await page.waitForTimeout(900);
    const gaps = await page.evaluate(() => window.__gaps.slice(1));
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    const worst = Math.max(...gaps);
    const dropped = gaps.filter((g) => g > FRAME * 1.5).length;
    notes.push(`${name}: real time, CPU 4x slower: longest frame ${worst.toFixed(1)}ms, ${dropped} of ${gaps.length} frames over 25ms`);
  };

  for (const theme of ["light", "dark"]) {
    const [w, h] = [390, 844];
    const { ctx, page } = await open(w, h, theme);
    await page.goto(BASE + "/dashboard", { waitUntil: "domcontentloaded", timeout: 45000 });
    await settle(page);
    if (!(await page.locator("nav.tab-bar").isVisible())) {
      fail(`${theme}: the tab bar isn't showing on /dashboard at ${w}px`);
      await ctx.close();
      continue;
    }
    // Room to scroll, in case the page is short.
    await page.evaluate(() => {
      if (document.documentElement.scrollHeight < innerHeight + 900) {
        const d = document.createElement("div");
        d.style.height = "900px";
        document.querySelector("main").append(d);
      }
    });
    const full = await page.evaluate(measure);

    // Is the glass really blurring? Put hard black-and-white stripes behind the bar, and a
    // second plain glass square beside it as a control, and measure how much the stripes
    // still show through each (0 = fully smoothed, 1 = as sharp as without glass).
    const sharp = await page.evaluate(async () => {
      const nav = document.querySelector("nav.tab-bar");
      const r = nav.getBoundingClientRect();
      const stripes = document.createElement("div");
      stripes.style.cssText = `position:fixed;left:0;right:0;top:${r.top - 30}px;height:${r.height + 60}px;z-index:39;background:repeating-linear-gradient(90deg,#000 0 3px,#fff 3px 6px)`;
      const control = document.createElement("div");
      control.style.cssText = `position:fixed;left:8px;top:${r.top - 26}px;width:40px;height:20px;z-index:41;background:rgb(128 128 128/.2);backdrop-filter:blur(24px);-webkit-backdrop-filter:blur(24px)`;
      document.body.append(stripes, control);
      await new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(d)));
      window.__stripes = [stripes, control];
      return { bar: { x: r.left + r.width * 0.5 + 4, y: r.top + 3, w: 30, h: 8 }, control: { x: 16, y: r.top - 22, w: 24, h: 10 }, open: { x: 16, y: r.top - 29, w: 24, h: 2 } };
    });
    const spread = async (box) => {
      const png = await page.screenshot({ clip: { x: box.x, y: box.y, width: box.w, height: box.h } });
      return page.evaluate(async (b64) => {
        const img = new Image();
        img.src = "data:image/png;base64," + b64;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext("2d");
        g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let lo = 255, hi = 0;
        for (let i = 0; i < d.length; i += 4) {
          const v = (d[i] + d[i + 1] + d[i + 2]) / 3;
          lo = Math.min(lo, v);
          hi = Math.max(hi, v);
        }
        return hi - lo;
      }, png.toString("base64"));
    };
    const ref = await spread(sharp.open);
    const through = (await spread(sharp.bar)) / ref;
    const ctrl = (await spread(sharp.control)) / ref;
    await page.evaluate(() => window.__stripes.forEach((e) => e.remove()));
    notes.push(`${theme}: stripes showing through the glass ${through.toFixed(2)} (control glass ${ctrl.toFixed(2)}; 0 = fully blurred, 1 = no blur)`);
    if (ctrl < 0.2 && through > 0.2) fail(`${theme}: the bar's glass isn't blurring (stripes show through at ${through.toFixed(2)}, a plain glass square at ${ctrl.toFixed(2)})`);

    // Shrink on scroll down.
    await page.evaluate(() => {
      window.__p = window.__catchBar();
    });
    await page.evaluate(() => window.scrollTo(0, 600));
    const down = await film(page, `${theme}-shrink`, w, h, await page.evaluate(measure));
    if (down) {
      const last = down.at(-1);
      if (Math.abs(last.nav.w / full.nav.w - 0.86) > 0.01) fail(`${theme}-shrink: small bar is ${(last.nav.w / full.nav.w).toFixed(3)} of full width, wanted 0.86`);
      oneWay(`${theme}-shrink`, "capsule width", down.map((f) => f.nav.w), last.nav.w);
      oneWay(`${theme}-shrink`, "capsule top", down.map((f) => f.nav.y), last.nav.y);
      if (last.label > 0.01) fail(`${theme}-shrink: labels still showing on the small bar`);
    }
    // Grow back on scroll up.
    await page.evaluate(() => {
      window.__p = window.__catchBar();
    });
    await page.evaluate(() => window.scrollTo(0, 300));
    const up = await film(page, `${theme}-grow`, w, h, await page.evaluate(measure));
    if (up) {
      oneWay(`${theme}-grow`, "capsule width", up.map((f) => f.nav.w), full.nav.w);
      oneWay(`${theme}-grow`, "capsule top", up.map((f) => f.nav.y), full.nav.y);
      if (up.at(-1).label < 0.99) fail(`${theme}-grow: labels didn't come back`);
    }

    // Slide to another tab.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(500);
    const from = await page.evaluate(measure);
    await page.evaluate(() => {
      window.__p = window.__catchBar();
    });
    await page.locator('nav.tab-bar a[href="/portfolio"]').click();
    const slide = await film(page, `${theme}-slide`, w, h, { docH: null });
    // The new page has its own height, so only the bar is checked here: two tabs to the right.
    if (slide) oneWay(`${theme}-slide`, "pill", slide.map((f) => f.pill.x), from.pill.x + from.pill.w * 2);

    // The same movements in real time, slowed down.
    await settle(page);
    await realTime(page, `${theme}-slide`, () => page.locator('nav.tab-bar a[href="/watchlist"]').click());
    await page.evaluate(() => {
      const d = document.createElement("div");
      d.style.height = "1200px";
      document.querySelector("main").append(d);
    });
    await realTime(page, `${theme}-shrink`, () => page.evaluate(() => window.scrollTo(0, 700)));
    await ctx.close();
  }

  // Every phone width, at rest.
  for (const [w, h] of [[320, 640], [360, 780], [375, 812], [390, 844], [414, 896], [430, 932], [600, 960]]) {
    const { ctx, page } = await open(w, h, "light");
    await page.goto(BASE + "/dashboard", { waitUntil: "domcontentloaded", timeout: 45000 });
    await settle(page);
    const r = await page.evaluate(() => {
      const nav = document.querySelector("nav.tab-bar");
      if (!nav || !nav.offsetParent && getComputedStyle(nav).position !== "fixed") return null;
      const b = nav.getBoundingClientRect();
      const links = [...nav.querySelectorAll("a")].map((a) => {
        const lr = a.getBoundingClientRect();
        const lab = a.querySelector(".tab-bar-label");
        return { w: lr.width, h: lr.height, cut: lab.scrollWidth > lab.clientWidth + 1 || lab.getBoundingClientRect().width > lr.width };
      });
      const space = document.querySelector(".tab-bar-space").getBoundingClientRect().height;
      return { left: b.left, right: innerWidth - b.right, bottom: innerHeight - b.bottom, h: b.height, links, space };
    });
    if (!r) {
      fail(`${w}px: no tab bar`);
      await ctx.close();
      continue;
    }
    if (r.left < 10 || r.right < 10) fail(`${w}px: bar is ${r.left.toFixed(1)}px / ${r.right.toFixed(1)}px from the edges`);
    if (Math.abs(r.left - r.right) > 0.5) fail(`${w}px: bar isn't centred (${r.left.toFixed(1)} vs ${r.right.toFixed(1)})`);
    r.links.forEach((l, i) => {
      if (l.h < 44 || l.w < 44) fail(`${w}px: tab ${i + 1} is ${l.w.toFixed(0)}x${l.h.toFixed(0)}, under 44px`);
      if (l.cut) fail(`${w}px: tab ${i + 1}'s label is cut off`);
    });
    if (r.space < r.h + r.bottom) fail(`${w}px: the end of the page would sit under the bar (space ${r.space}px, bar takes ${r.h + r.bottom}px)`);
    await page.screenshot({ path: `${OUT}/rest-${w}.png`, clip: { x: 0, y: h - 120, width: w, height: 120 } });
    await ctx.close();
  }
  await browser.close();

  // A strip per movement: every frame, top to bottom, with its time.
  const page = await (await chromium.launch()).newPage({ viewport: { width: 420, height: 400 } });
  for (const s of strips) {
    const rows = s.frames
      .map((f) => `<figure><img src="data:image/png;base64,${fs.readFileSync(`${OUT}/${f.file}`).toString("base64")}"><figcaption>${f.i} · ${f.t}ms</figcaption></figure>`)
      .join("");
    await page.setContent(`<style>body{margin:0;background:#222;font:12px system-ui;color:#aaa}figure{margin:0 0 4px;position:relative}img{width:390px;display:block}figcaption{position:absolute;left:6px;top:4px;background:#000a;color:#fff;padding:1px 5px;border-radius:9px}</style>${rows}`);
    await page.screenshot({ path: `${OUT}/strip-${s.name}.png`, fullPage: true });
    // MOTION_PRINT=1 also writes each strip into the log as a base64 JPEG, for reading the
    // frames where the artifact can't be downloaded. Run the workflow by hand to turn it on.
    if (process.env.MOTION_PRINT === "1") {
      const jpg = await page.screenshot({ type: "jpeg", quality: 82, fullPage: true });
      console.log(`strip-jpeg ${s.name} ${jpg.toString("base64")}`);
    }
  }
  await page.context().browser().close();
  fs.writeFileSync(
    `${OUT}/index.html`,
    `<!doctype html><meta charset=utf-8><title>Tab bar motion</title><style>body{font:13px system-ui;margin:16px;background:#111;color:#ddd}section{margin-bottom:24px}div{display:flex;flex-wrap:wrap;gap:6px}img{width:260px;display:block}</style>` +
      strips.map((s) => `<section><h3>${s.name} (${s.total}ms, ${s.frames.length} frames)</h3><div>${s.frames.map((f) => `<figure style=margin:0><img src="${f.file}"><figcaption>${f.i} · ${f.t}ms</figcaption></figure>`).join("")}</div></section>`).join("")
  );
  fs.writeFileSync(`${OUT}/frames.json`, JSON.stringify(strips, null, 1));
  const lines = [fails.length ? `${fails.length} problems` : "Tab bar motion: every frame ok", ...fails.map((f) => `FAIL ${f}`), "", ...notes];
  lines.push("", ...strips.map((s) => `${s.name}: ${s.total}ms, ${s.frames.length} frames`));
  console.log(lines.join("\n"));
  if (fails.length) process.exit(1);
}
