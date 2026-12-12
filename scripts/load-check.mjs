// Load check: does every page load without moving, and without showing the wrong
// signed-in state first?
//
// Usage:
//   node load-check.mjs serve                 # fake backend on :4010 (start it before `next build`)
//   node load-check.mjs <siteUrl> <outDir>    # run the check against a built site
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
// Screenshots of the first frames and the settled page are saved for every failure, and
// for every page when SHOTS=1.
// Exits 1 when anything fails, unless REPORT_ONLY=1.
// Env: SIZES ("390x844,1440x900"), THEMES ("light,dark"), PAGES ("home,stock"), CLS_LIMIT.
import fs from "node:fs";
import http from "node:http";

const LIMIT = Number(process.env.CLS_LIMIT ?? 0.001);
const API_DELAY = 1200; // ms before each backend answer in the browser
const FONT_DELAY = 700;
const LOGO_DELAY = 900;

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
    ["settings", "/settings"],
  ];
  const SIZES = (process.env.SIZES ?? "390x844,1440x900,1920x1080").split(",").map((s) => s.split("x").map(Number));
  const THEMES = (process.env.THEMES ?? "light,dark").split(",");
  const ONLY = process.env.PAGES ? new Set(process.env.PAGES.split(",")) : null;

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

  const TINY_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const browser = await chromium.launch();
  const rows = [];
  // One worker per screen size, side by side.
  await Promise.all(SIZES.map(([w, h]) => runSize(w, h)));
  async function runSize(w, h) {
  for (const signedIn of [false, true]) {
    for (const [key, path] of signedIn ? PRIVATE : PUBLIC) {
      if (ONLY && !ONLY.has(key)) continue;
      {
        for (const theme of THEMES) {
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
          await page.route(/\/logo\//, async (route) => {
            await sleep(LOGO_DELAY);
            await route.fulfill({ status: 200, contentType: "image/png", body: TINY_PNG }).catch(() => {});
          });
          await page.route(/\.woff2(\?|$)/, async (route) => {
            await sleep(FONT_DELAY);
            await route.continue().catch(() => {});
          });
          await page.route(/\/_vercel\/|google\.com|gstatic\.com|challenges\.cloudflare\.com/, (r) => r.abort());

          let early = null;
          try {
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
          const cls = result.shifts.reduce((s, e) => s + e.value, 0);
          const failed = cls > LIMIT || result.wrong.length > 0 || result.overlaps.length > 0;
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
    for (const s of [...r.shifts].sort((a, b) => b.value - a.value).slice(0, 4)) {
      lines.push(`  shift ${s.value.toFixed(4)} at ${s.t}ms`);
      for (const src of s.sources.slice(0, 3)) lines.push(`    ${src.node}  ${src.from.join(",")} → ${src.to.join(",")}`);
    }
  }
  lines.push("", "All loads:");
  for (const r of rows) lines.push(`${r.failed ? "FAIL" : "ok  "} ${r.tag.padEnd(34)} CLS ${r.cls.toFixed(4)}${r.wrong.length ? `  wrong state: ${r.wrong.map((x) => x.el).join("; ")}` : ""}${r.overlaps.length ? `  layout problems: ${r.overlaps.length}` : ""}`);
  console.log(lines.join("\n"));
  if (bad.length && process.env.REPORT_ONLY !== "1") process.exit(1);
  if (rows.some((r) => r.overlaps.length)) {
    console.log("\nOverlapping controls fail the check even in report-only mode.");
    process.exit(1);
  }
}
