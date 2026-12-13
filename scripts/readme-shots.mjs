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


/* ─── PREVIEW ONLY: filings with NSE's new summaries ────────────────── */

// Copied from NSE's corporate-announcements answer for RELIANCE on Dec 13, 2026: the two
// newest filings carry NSE's own summary (voiceSummary) and read-out (voiceUrl); older ones don't.
const BRIEFS = {
  "106884613": {
    category: "Press release",
    summary: "Press release: Gas migration dispute settlement agreement with RIL restores Govt. with principal and interest at current exchange rate.",
    time: "2026-12-11T06:39:25.000Z",
    url: "https://nsearchives.nseindia.in/corporate/kavinavora_11122026120916_SE_11122026MR_signed.pdf",
    size: "1.6 MB",
    audio: "https://nsearchives.nseindia.in/ann_voice/kavinavora_11122026120916_SE_11122026MR_signed.mp3",
    brief: "Reliance Industries Limited filed a media release regarding a settlement of the KG-D6 gas migration dispute with the Government of India. Under the agreement, RIL will pay 16,371 crore rupees in two equal installments in December 2026 and April 2027. The Supreme Court disposed of RIL’s Special Leave Petition in terms of this settlement. The payment covers the principal demand raised in 2016 with interest, calculated at the current exchange rate. Upon payment, RIL stands fully and finally discharged. The settlement expressly records no admission of liability by RIL. The parties requested the Court to vacate prior orders and expunge adverse findings against RIL. bp is separately discussing its 33.33% share with the Government and the mediator.",
  },
  "106884602": {
    category: "Update",
    summary: "Update to disclosure dated March 4, 2025 on the KG D6 gas migration claims against Reliance Industries Limited (RIL) by Government of India (GoI).",
    time: "2026-12-11T06:27:20.000Z",
    url: "https://nsearchives.nseindia.in/corporate/kavinavora_11122026115709_SE_11122026Reg30_signed.pdf",
    size: "1.5 MB",
    audio: "https://nsearchives.nseindia.in/ann_voice/kavinavora_11122026115709_SE_11122026Reg30_signed.mp3",
    brief: "Reliance Industries Limited has executed a settlement agreement with the Government of India regarding KG D6 Gas Migration Claims. The settlement amount is Rs. 16,371 crore, covering RIL's 66.67% participating interest share. This amount represents full restoration of dues to the Government of India. RIL will pay the settlement in two equal installments, with the first due in December 2026 and the second in April 2027. Upon payment, RIL will be fully discharged from the claims. The settlement is without admission of liability or wrongdoing by RIL. The Supreme Court disposed of RIL's Special Leave Petition in terms of this agreement. A detailed order is awaited. bp is separately discussing its 33.33% interest share with the Government of India.",
  },
};

async function mockFilings(search) {
  let live = { available: true, filings: [], source: "nse" };
  try {
    const r = await fetch(`${LIVE}/api/v2/market/filings${search}`, { signal: AbortSignal.timeout(20000) });
    if (r.ok) live = await r.json();
  } catch {}
  const ids = new Set(live.filings.map((f) => f.id));
  const extra = Object.entries(BRIEFS).filter(([id]) => !ids.has(id)).map(([id, b]) => ({ id, ...b }));
  const filings = [...extra, ...live.filings.map((f) => (BRIEFS[f.id] ? { ...f, ...BRIEFS[f.id], category: f.category, summary: f.summary } : f))];
  filings.sort((a, b) => Date.parse(b.time) - Date.parse(a.time));
  await Promise.all(
    filings.map(async (f) => {
      if (f.size || !f.url) return;
      f.size = (await sizeOf(f.url)) ?? null;
    }),
  );
  console.log(`mock filings: ${live.filings.length} live, ${extra.length} added`);
  return { ...live, available: true, filings };
}

const sizes = new Map();
async function sizeOf(u) {
  if (!sizes.has(u))
    sizes.set(
      u,
      fetch(u, { headers: { "user-agent": "Mozilla/5.0", range: "bytes=0-0" }, signal: AbortSignal.timeout(15000) })
        .then((r) => {
          const n = Number(r.headers.get("content-range")?.split("/")[1]);
          r.arrayBuffer().catch(() => {});
          if (!n) return null;
          return n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`;
        })
        .catch(() => null),
    );
  return sizes.get(u);
}

// What NSE's archive answers from here, for an in-app reader: status and the headers that matter.
async function probe(u) {
  try {
    const r = await fetch(u, { headers: { "user-agent": "Mozilla/5.0", range: "bytes=0-1023" }, signal: AbortSignal.timeout(20000) });
    const h = (k) => r.headers.get(k);
    console.log(`PROBE ${u} -> ${r.status} type=${h("content-type")} len=${h("content-length")} range=${h("content-range")} accept-ranges=${h("accept-ranges")} xfo=${h("x-frame-options")} csp=${h("content-security-policy")} acao=${h("access-control-allow-origin")} cache=${h("cache-control")} server=${h("server")}`);
    await r.arrayBuffer().catch(() => {});
  } catch (e) {
    console.log(`PROBE ${u} failed: ${e.message}`);
  }
}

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
  await probe(BRIEFS["106884613"].url);
  await probe(BRIEFS["106884613"].audio);
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
    "access-control-expose-headers": "Accept-Ranges, Content-Range, Content-Length",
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
      if (path === "/market/filings" && url.searchParams.get("symbol") === "RELIANCE") {
        res.writeHead(200, { ...cors, "content-type": "application/json" });
        return res.end(JSON.stringify(await mockFilings(url.search)));
      }
      if (url.pathname === "/mock/pdf") {
        const u = url.searchParams.get("u") ?? "";
        if (!/^https:\/\/nsearchives\.nseindia\.in\//.test(u)) {
          res.writeHead(400, cors);
          return res.end();
        }
        try {
          const range = req.headers.range;
          const up = await fetch(u, { headers: { "user-agent": "Mozilla/5.0", ...(range ? { range } : {}) }, signal: AbortSignal.timeout(30000) });
          const buf = Buffer.from(await up.arrayBuffer());
          console.log(`PDF ${range ?? "full"} ${u} -> ${up.status} ${buf.length} bytes`);
          const pass = Object.fromEntries(["content-range", "accept-ranges"].map((k) => [k, up.headers.get(k)]).filter(([, v]) => v));
          res.writeHead(up.status, {
            ...cors,
            ...pass,
            "content-length": String(buf.length),
            "access-control-expose-headers": "Accept-Ranges, Content-Range, Content-Length",
            "content-type": up.headers.get("content-type") ?? "application/pdf",
          });
          return res.end(buf);
        } catch (e) {
          console.log(`PDF ${u} failed: ${e.message}`);
          res.writeHead(502, cors);
          return res.end();
        }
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
  // PREVIEW ONLY: the filings designs. [name, path, signed in, devices, action]
  const PAGES = [
    ["ff", "/stocks/RELIANCE?fv=f", true, ["desktop", "phone"], "tabs"],
    ["ff-more", "/stocks/RELIANCE?fv=f", true, ["desktop", "phone"], "more"],
    ["fv", "/stocks/RELIANCE?fv=f&read=106884613", true, ["desktop", "phone"], "reader"],
    ["fv-ai", "/stocks/RELIANCE?fv=f&read=106884613&view=ai", true, ["desktop", "phone"], "reader"],
    ["fv-zoom", "/stocks/RELIANCE?fv=f&read=106884613&view=zoom", true, ["desktop"], "reader"],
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
  for (const [name, path, signedIn, devices, action] of PAGES) {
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
        // Analytics and Google sign-in have nothing to show here.
        await page.route(/\/_vercel\/|accounts\.google\.com|challenges\.cloudflare\.com/, (r) => r.abort());
        try {
          await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 45000 });
        } catch {}
        await page.waitForTimeout(3500);
        page.on("console", (m) => m.text().startsWith("pdf failed") && console.log(m.text()));
        if (action === "tabs" || action === "full" || action === "more") {
          const tabs = page.locator('[role="tablist"]').filter({ has: page.getByRole("tab", { name: "Filings" }) }).first();
          await tabs.evaluate((el, top) => {
            window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - top + 1);
          }, device === "phone" ? 56 : 64).catch((e) => console.log("scroll failed", e.message));
          await page.waitForTimeout(800);
          await page.waitForSelector("[data-pdf-done]", { timeout: 20000 }).catch(() => {});
          if (action === "more") await page.evaluate((phone) => window.scrollBy(0, phone ? 640 : 560), device === "phone");
          await page.waitForFunction(() => document.querySelectorAll("[data-thumb-loading]").length === 0, null, { timeout: 45000 }).catch(() => console.log("thumbs still loading"));
          await page.waitForTimeout(500);
        }
        if (action === "reader" || action === "reader-doc") {
          await page.waitForSelector("[data-reader-scroll]", { timeout: 15000 }).catch(() => {});
          await page.waitForSelector("[data-reader-scroll][data-pdf-done]", { timeout: 30000 }).catch(() => {});
          await page.waitForTimeout(600);
          if (action === "reader-doc")
            await page.evaluate(() => {
              const el = document.querySelector("[data-reader-scroll]");
              const doc = [...document.querySelectorAll("[data-reader-scroll] h3")].find((h) => h.textContent === "Document");
              if (el && doc) el.scrollTop = doc.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 64;
            });
          await page.waitForTimeout(500);
        }
        const png = await page.screenshot({ fullPage: action === "full" });
        const file = `${OUT}/${name}-${device}-${theme}.webp`;
        await sharp(png).resize({ width: d.width }).webp({ quality: 82, effort: 6 }).toFile(file);
        console.log(`${file}  ${Math.round(fs.statSync(file).size / 1024)} KB`);
        await ctx.close();
      }
    }
  }
  await browser.close();
}
