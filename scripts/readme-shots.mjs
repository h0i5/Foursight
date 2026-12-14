// Screenshots for the README, of the real site with live market data and a made-up account.
//
// Usage:
//   node readme-shots.mjs serve               # backend on :4010 (start it before `next build`)
//   node readme-shots.mjs <siteUrl> <outDir>  # take the screenshots of a built site
//
// Build the site with NEXT_PUBLIC_API_URL=http://127.0.0.1:4010/api/v1. The backend here
// answers account routes (holdings, orders, watchlist, profile) from the sample account
// below, priced at today's live quotes, and passes every market route to the live backend,
// so charts, movers and indices are real. Nothing from a real account is ever shown, and
// no order, sign-in or account change reaches the live backend.
//
// Writes WebP files named <page>-<desktop|phone>-<light|dark>.webp into outDir.
// Env: SHOTS ("landing,stock") to take only some.
import fs from "node:fs";
import http from "node:http";

const LIVE = "https://foursight-backend.harshiyer.workers.dev";
const PORT = 4010;

/* ─── Sample account ───────────────────────────────────────────────── */

// [symbol, quantity, average buy price as a share of today's price]
const HOLDINGS = [
  ["RELIANCE", 25, 0.94],
  ["HDFCBANK", 30, 1.03],
  ["INFY", 20, 0.91],
  ["ITC", 100, 0.97],
  ["BHARTIARTL", 15, 0.88],
  ["TITAN", 8, 1.05],
];
const WATCHLIST = ["TCS", "ICICIBANK", "SBIN", "LT", "SUNPHARMA", "MARUTI"];
const START_CASH = 250000; // what every new account starts with
const DAY = 86400000;

const round2 = (n) => Math.round(n * 100) / 100;

async function liveQuotes(symbols) {
  for (const v of ["v2", "v1"]) {
    try {
      const res = await fetch(`${LIVE}/api/${v}/market/quotes?symbols=${symbols.join(",")}`, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) continue;
      const d = await res.json();
      if (d?.quotes && Object.keys(d.quotes).length) return d.quotes;
    } catch {}
  }
  throw new Error("couldn't read live quotes");
}

async function sampleAccount() {
  const q = await liveQuotes([...HOLDINGS.map((h) => h[0]), ...WATCHLIST]);
  console.log(`sample account priced from ${Object.keys(q).length} live quotes`);
  const now = Date.now();
  const price = (s) => Number(q[s]?.price ?? 0);
  const change = (s) => Number(q[s]?.change ?? 0);
  const changePct = (s) => Number(q[s]?.changePct ?? 0);

  const holdings = HOLDINGS.filter(([s]) => price(s) > 0).map(([s, qty, f]) => ({ s, qty, avg: round2(price(s) * f) }));
  const spent = round2(holdings.reduce((t, h) => t + h.qty * h.avg, 0));
  const orders = holdings.map((h, i) => ({ id: i + 1, s: h.s, qty: h.qty, price: h.avg, side: "BUY", at: now - (holdings.length - i) * 3 * DAY }));

  return {
    "/auth/verifyToken": { valid: true },
    "/auth/getAccountDetails": {
      scrips: holdings.map((h) => ({ scrip: h.s, quantity: h.qty, buyPrice: h.avg })),
      orderBook: orders.map((o) => ({ scrip: o.s, quantity: o.qty, price: o.price, type: o.side, time: new Date(o.at).toISOString() })),
      spentCash: spent,
      remainingCash: round2(START_CASH - spent),
    },
    "/transaction/getAccountProfit": {
      overallProfit: round2(holdings.reduce((t, h) => t + (price(h.s) - h.avg) * h.qty, 0)),
      profitArray: holdings.map((h) => ({
        scrip: h.s,
        ltp: price(h.s),
        profit: round2((price(h.s) - h.avg) * h.qty),
        profitPerShare: round2(price(h.s) - h.avg),
        dayChange: change(h.s),
        dayChangePerc: changePct(h.s),
      })),
    },
    "/getWatchList": Object.fromEntries(
      WATCHLIST.filter((s) => price(s) > 0).map((s, i) => [i, { symbol: s, ltp: price(s), dayChange: change(s), dayChangePerc: changePct(s) }]),
    ),
    "/me/orders": {
      orders: [...orders].reverse().map((o) => ({ id: o.id, symbol: o.s, quantity: o.qty, pricePaise: Math.round(o.price * 100), side: o.side, executedAt: new Date(o.at).toISOString() })),
      nextBefore: null,
    },
    "/me/pending": { orders: [], queueing: true },
    "/me/email": { productUpdates: true },
    "/me/profile": {
      displayName: "Demo",
      handle: "demo",
      email: "demo@example.com",
      avatar: "initials",
      photoUrl: null,
      signIn: { password: true, google: false },
      hideFromLeaderboards: true,
      handleChangeableFrom: null,
    },
  };
}

// Anything that reads or changes an account, other than the sample answers above, stays here.
const ACCOUNT = /^\/(auth|me|transaction|getWatchList|getPortfolioDetails|login|register|logout)(\/|$)/;

/* ─── Backend ──────────────────────────────────────────────────────── */

const readBody = (req) =>
  new Promise((resolve, reject) => {
    const parts = [];
    req.on("data", (c) => parts.push(c));
    req.on("end", () => resolve(Buffer.concat(parts).toString("utf8")));
    req.on("error", reject);
  });

if (process.argv[2] === "serve") {
  const account = await sampleAccount();
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
    "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS",
  };
  http
    .createServer(async (req, res) => {
      const url = new URL(req.url, "http://x");
      const path = url.pathname.replace(/^\/api\/v[12]/, "");
      if (req.method === "OPTIONS") {
        res.writeHead(204, cors);
        return res.end();
      }
      if (ACCOUNT.test(path)) {
        const body = account[path];
        res.writeHead(body ? 200 : 404, { ...cors, "content-type": "application/json" });
        return res.end(JSON.stringify(body ?? { message: "not in the sample account" }));
      }
      // Market routes: v2 ones are GETs, the older v1 ones are POSTs with a small JSON body.
      if (req.method !== "GET" && req.method !== "POST") {
        res.writeHead(405, cors);
        return res.end();
      }
      try {
        const body = req.method === "POST" ? await readBody(req) : undefined;
        const up = await fetch(LIVE + url.pathname + url.search, {
          method: req.method,
          headers: body ? { "content-type": "application/json" } : {},
          body,
          signal: AbortSignal.timeout(20000),
        });
        const buf = Buffer.from(await up.arrayBuffer());
        console.log(`${req.method} ${url.pathname} -> ${up.status}`);
        res.writeHead(up.status, { ...cors, "content-type": up.headers.get("content-type") ?? "application/json" });
        res.end(buf);
      } catch (e) {
        console.log(`${req.method} ${url.pathname} failed: ${e.message}`);
        res.writeHead(502, cors);
        res.end();
      }
    })
    .listen(PORT, "127.0.0.1", () => console.log(`readme backend on http://127.0.0.1:${PORT}`));
} else {
  await shoot();
}

/* ─── Screenshots ──────────────────────────────────────────────────── */

async function shoot() {
  const { chromium } = await import("playwright");
  const sharp = (await import("sharp")).default;
  const BASE = process.argv[2] || "http://localhost:3000";
  const OUT = process.argv[3] || "screenshots";
  fs.mkdirSync(OUT, { recursive: true });

  // [name, path, signed in, devices], as the README uses them.
  const PAGES = [
    ["landing", "/", false, ["desktop"]],
    ["dashboard", "/dashboard", true, ["desktop", "phone"]],
    ["stock", "/stocks/RELIANCE", true, ["desktop", "phone"]],
    ["index", "/indices/nifty-50", true, ["desktop", "phone"]],
    ["topmovers", "/topmovers", true, ["desktop"]],
    ["portfolio", "/portfolio", true, ["desktop", "phone"]],
    ["watchlist", "/watchlist", true, ["desktop"]],
  ];
  const DEVICES = {
    desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, width: 1600 },
    phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, width: 780, isMobile: true, hasTouch: true },
  };
  const ONLY = process.env.SHOTS ? new Set(process.env.SHOTS.split(",")) : null;

  const b64url = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const TOKEN = `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({ username: "demo", clientID: "c-demo", email: "demo@example.com", exp: 4102444800 })}.sig`;
  const host = new URL(BASE).hostname;
  const SESSION = ["token", "clientID", "username", "email"].map((name, i) => ({
    name,
    value: [TOKEN, "c-demo", "demo", "demo@example.com"][i],
    domain: host,
    path: "/",
    sameSite: "Lax",
  }));

  // Linux Chromium hints fonts by default, which rounds each letter's width up and spreads
  // small text apart. Real phones and Macs don't, so turn it off to match them.
  const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });
  // Only the part of the landing page from the end of "The market right now" to the start of
  // "Also in Foursight", so the section in between can be compared. Preview branches only.
  const clipOf = () =>
    page_.evaluate(() => {
      const top = (el) => el.getBoundingClientRect().top + window.scrollY;
      const m = document.getElementById("market");
      const a = document.getElementById("also");
      const y0 = Math.max(0, top(m) + m.offsetHeight - 260);
      const y1 = top(a) + 340;
      return { x: 0, y: y0, width: document.documentElement.clientWidth, height: y1 - y0 };
    });
  let page_;
  for (const device of ["desktop", "phone"]) {
    const d = DEVICES[device];
    for (const theme of ["light", "dark"]) {
      const ctx = await browser.newContext({
        viewport: d.viewport,
        deviceScaleFactor: d.deviceScaleFactor,
        isMobile: d.isMobile ?? false,
        hasTouch: d.hasTouch ?? false,
        colorScheme: theme,
        timezoneId: "Asia/Kolkata",
        locale: "en-IN",
      });
      await ctx.addInitScript((t) => {
        try {
          localStorage.setItem("theme", t);
        } catch {}
      }, theme);
      const page = await ctx.newPage();
      page_ = page;
      await page.route(/\/_vercel\/|accounts\.google\.com|challenges\.cloudflare\.com/, (r) => r.abort());
      try {
        await page.goto(BASE + "/", { waitUntil: "networkidle", timeout: 45000 });
      } catch {}
      await page.waitForTimeout(3500);
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo(0, 0); });
      await page.waitForTimeout(1500);
      const save = async (suffix) => {
        const png = await page.screenshot({ fullPage: true, clip: await clipOf() });
        const file = `${OUT}/section-${device}-${theme}${suffix}.jpg`;
        await sharp(png).resize({ width: d.width }).jpeg({ quality: 85 }).toFile(file);
        console.log(`${file}  ${Math.round(fs.statSync(file).size / 1024)} KB`);
      };
      await save("");
      const tab = page.locator("#tour button", { hasText: "Portfolio" });
      if (await tab.count()) {
        await tab.first().click();
        await page.waitForTimeout(800);
        await save("-portfolio");
      }
      await ctx.close();
    }
  }
  await browser.close();
}
