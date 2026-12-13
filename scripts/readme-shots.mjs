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

/* ─── Company data the live backend doesn't serve yet (preview only) ──── */

const SAMPLE = {
  INFY: {
    company: {
      symbol: "INFY",
      available: true,
      industry: "Information Technology",
      index: "Nifty 50",
      lotSize: 400,
      shares: 4052000000,
      ttmEps: 76.12,
      dividendsPastYear: 51,
      upcoming: [{ date: "2027-01-15", kind: "results", label: "Results" }],
      source: "nse",
    },
    financials: {
      symbol: "INFY",
      available: true,
      basis: "consolidated",
      bank: false,
      quarters: [
        { end: "2026-09-30", revenue: 49244, profit: 7838, eps: 18.92 },
        { end: "2026-06-30", revenue: 48230, profit: 7720, eps: 18.63 },
        { end: "2026-03-31", revenue: 46860, profit: 7012, eps: 16.95 },
        { end: "2025-12-31", revenue: 45120, profit: 6806, eps: 16.42 },
        { end: "2025-09-30", revenue: 44490, profit: 7364, eps: 17.76 },
      ],
      actions: [
        { exDate: "2026-11-03", kind: "dividend", label: "Interim dividend", amount: 26 },
        { exDate: "2026-06-10", kind: "dividend", label: "Final dividend", amount: 25 },
        { exDate: "2025-11-14", kind: "buyback", label: "Buyback", amount: null },
        { exDate: "2025-10-27", kind: "dividend", label: "Interim dividend", amount: 23 },
        { exDate: "2025-05-30", kind: "dividend", label: "Final dividend", amount: 22 },
      ],
      source: "nse",
    },
    encumbered: 0,
    // Answered when the live shareholding can't be read, so a flaky NSE read doesn't spoil the shots.
    shareholding: {
      symbol: "INFY",
      available: true,
      quarters: [
        { date: "2026-09-30", promoter: 13.9, fii: 27.44, dii: 42.85, mf: 22.96, others: 15.81 },
        { date: "2026-06-30", promoter: 13.82, fii: 27.09, dii: 42.96, mf: 22.6, others: 16.13 },
      ],
      source: "nse",
    },
    peers: {
      symbol: "INFY",
      available: true,
      group: "Nifty IT",
      peers: [
        { symbol: "TCS", name: "Tata Consultancy Services Limited" },
        { symbol: "HCLTECH", name: "HCL Technologies Limited" },
        { symbol: "WIPRO", name: "Wipro Limited" },
        { symbol: "TECHM", name: "Tech Mahindra Limited" },
        { symbol: "LTM", name: "LTIMindtree Limited" },
        { symbol: "COFORGE", name: "Coforge Limited" },
      ],
      source: "nse",
    },
    delivery: {
      symbol: "INFY",
      available: true,
      delivery: { date: "2026-12-11", percent: 70.66, delivered: 4521337, traded: 6398722 },
      source: "nse",
    },
    // Made-up names: a sample of the shape, not real disclosures.
    insider: {
      symbol: "INFY",
      available: true,
      trades: [
        { date: "2026-12-04", name: "Meera Pillai", category: "Promoter Group", action: "sell", mode: "Market Sale", shares: 850000, value: 1610000000, holdingAfter: 0.58 },
        { date: "2026-11-20", name: "Vikram Shah", category: "Employees/Designated Employees", action: "buy", mode: "ESOP", shares: 12400, value: 23300000, holdingAfter: 0.01 },
        { date: "2026-11-12", name: "Arun Rao", category: "Promoters", action: "pledge", mode: null, shares: 200000, value: null, holdingAfter: 0.29 },
        { date: "2026-10-30", name: "Nisha Kulkarni", category: "Director", action: "sell", mode: "Market Sale", shares: 40000, value: 74200000, holdingAfter: 0.02 },
        { date: "2026-10-09", name: "Arun Rao", category: "Promoters", action: "revoke", mode: null, shares: 150000, value: null, holdingAfter: 0.29 },
        { date: "2026-09-18", name: "Karthik Menon", category: "Employees/Designated Employees", action: "buy", mode: "ESOP", shares: 3500, value: 6500000, holdingAfter: 0 },
      ],
      source: "nse",
    },
    deals: {
      symbol: "INFY",
      available: true,
      date: "2026-12-11",
      deals: [
        { kind: "block", side: "buy", client: "NORTHGATE MUTUAL FUND", shares: 1250000, price: 1885.4 },
        { kind: "bulk", side: "sell", client: "BLUE HARBOUR CAPITAL INVESTMENTS (MAURITIUS) PTE - ODI", shares: 640000, price: 1891.25 },
      ],
      source: "nse",
    },
  },
};

/** Routes the live backend doesn't serve yet: answered from SAMPLE, or as unavailable. */
const SAMPLED = { "/market/company": "company", "/market/financials": "financials", "/market/peers": "peers", "/market/delivery": "delivery", "/market/insider": "insider", "/market/deals": "deals" };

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
      const sym = (url.searchParams.get("symbol") ?? "").toUpperCase();
      if (SAMPLED[path]) {
        const body = SAMPLE[sym]?.[SAMPLED[path]] ?? { symbol: sym, available: false };
        res.writeHead(200, { ...cors, "content-type": "application/json" });
        return res.end(JSON.stringify(body));
      }
      if (path === "/market/shareholding" && SAMPLE[sym]) {
        try {
          const up = await fetch(LIVE + url.pathname + url.search, { signal: AbortSignal.timeout(20000) });
          let d = await up.json();
          if (!d?.available || !Array.isArray(d?.quarters) || !d.quarters.length) {
            console.log(`GET ${url.pathname} -> live unavailable, answering the sample`);
            d = SAMPLE[sym].shareholding;
          }
          if (Array.isArray(d?.quarters)) d.quarters = d.quarters.map((q) => ({ ...q, encumbered: q.encumbered ?? SAMPLE[sym].encumbered }));
          console.log(`GET ${url.pathname} -> ${up.status} (with encumbered)`);
          res.writeHead(200, { ...cors, "content-type": "application/json" });
          return res.end(JSON.stringify(d));
        } catch (e) {
          console.log(`GET ${url.pathname} failed: ${e.message}, answering the sample`);
          res.writeHead(200, { ...cors, "content-type": "application/json" });
          return res.end(JSON.stringify(SAMPLE[sym].shareholding));
        }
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

  // [name, path, signed in, devices, tab and toggle to open, pledged share for a sample,
  // heading to scroll to], for the company data preview. Overview is full page, so Key stats
  // and Peers at its end show; a tab is shot with its row stuck at the top, as someone reading
  // it would see it; with a heading, that heading sits just under the stuck row.
  const PAGES = [
    ["stock-overview", "/stocks/INFY", true, ["desktop", "phone"], []],
    ["stock-overview-peers", "/stocks/INFY", true, ["desktop", "phone"], ["Overview"], null, "Key stats"],
    ["stock-financials", "/stocks/INFY", true, ["desktop", "phone"], ["Financials"]],
    ["stock-financials-profit", "/stocks/INFY", true, ["desktop", "phone"], ["Financials", "Profit"]],
    ["stock-shareholding", "/stocks/INFY", true, ["desktop", "phone"], ["Shareholding"]],
    ["stock-insider-deals", "/stocks/INFY", true, ["desktop", "phone"], ["Shareholding"], null, "Insider trades"],
    ["stock-shareholding-sample-pledge", "/stocks/INFY", true, ["phone"], ["Shareholding"], 12.3],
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

  const browser = await chromium.launch();
  for (const [name, path, signedIn, devices, clicks, pledge, heading] of PAGES) {
    if (ONLY && !ONLY.has(name)) continue;
    for (const device of devices) {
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
        if (signedIn) await ctx.addCookies(SESSION);
        await ctx.addInitScript((t) => {
          try {
            localStorage.setItem("theme", t);
          } catch {}
        }, theme);
        const page = await ctx.newPage();
        // A made-up pledge, to show how the line looks; INFY's own is 0.
        if (pledge != null) {
          await page.route(/\/market\/shareholding/, async (route) => {
            const res = await route.fetch();
            const d = await res.json();
            d.quarters = (d.quarters ?? []).map((q) => ({ ...q, encumbered: pledge }));
            await route.fulfill({ response: res, json: d });
          });
        }
        // Analytics and Google sign-in have nothing to show here.
        await page.route(/\/_vercel\/|accounts\.google\.com|challenges\.cloudflare\.com/, (r) => r.abort());
        try {
          await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 45000 });
        } catch {}
        await page.waitForTimeout(3500);
        for (const tab of clicks) {
          try {
            await page.getByRole("tab", { name: tab, exact: true }).click({ timeout: 10000 });
          } catch (e) {
            console.log(`${name}: couldn't open ${tab}: ${e.message}`);
          }
          await page.waitForTimeout(3000);
        }
        if (clicks.length) {
          await page.evaluate((heading) => {
            const row = document.querySelector('[role="tablist"][aria-label^="About"]');
            const mark = row?.previousElementSibling;
            if (!row || !mark) return;
            const top = parseFloat(getComputedStyle(row).top);
            const h2 = heading && [...document.querySelectorAll("h2")].find((h) => h.textContent?.trim() === heading && h.offsetParent);
            if (h2) window.scrollTo(0, h2.getBoundingClientRect().top + window.scrollY - top - row.getBoundingClientRect().height - 24);
            else window.scrollTo(0, mark.getBoundingClientRect().top + window.scrollY - top);
          }, heading ?? null);
          await page.waitForTimeout(800);
        }
        const png = await page.screenshot({ fullPage: !clicks.length });
        const file = `${OUT}/${name}-${device}-${theme}.webp`;
        await sharp(png).resize({ width: d.width }).webp({ quality: 82, effort: 6 }).toFile(file);
        // A PNG beside it, for the preview only.
        await sharp(png).resize({ width: d.width }).png({ compressionLevel: 9 }).toFile(file.replace(/\.webp$/, ".png"));
        console.log(`${file}  ${Math.round(fs.statSync(file).size / 1024)} KB`);
        await ctx.close();
      }
    }
  }
  await browser.close();
}
