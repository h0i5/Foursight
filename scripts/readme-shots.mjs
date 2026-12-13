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
  // Hover-arrow preview (this branch only): each arrow link at rest and hovered, light and
  // dark, plus a short clip of the For agents button.
  const { chromium } = await import("playwright");
  const { execFileSync } = await import("node:child_process");
  const BASE = process.argv[2] || "http://localhost:3000";
  const OUT = process.argv[3] || "screenshots";
  fs.mkdirSync(OUT, { recursive: true });
  const b64url = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const TOKEN = `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({ username: "demo", clientID: "c-demo", email: "demo@example.com", exp: 4102444800 })}.sig`;
  const host = new URL(BASE).hostname;
  const SESSION = ["token", "clientID", "username", "email"].map((name, i) => ({
    name, value: [TOKEN, "c-demo", "demo", "demo@example.com"][i], domain: host, path: "/", sameSite: "Lax",
  }));
  // [name, path, signed in, selector]
  const TARGETS = [
    ["agents-button", "/", false, 'a[aria-label="Foursight for agents"]'],
    ["see-all-stocks", "/", false, 'a[href="/stocks"]:has-text("See all")'],
    ["signup-cta", "/", false, 'a[href="/signup"]:has-text("Sign up") >> nth=-1'],
    ["footer-card", "/", false, 'footer a[href="/agents"]'],
    ["agents-links", "/agents", false, 'a[href="/leaderboard"]:has-text("See the leaderboard")'],
    ["dashboard-balance", "/dashboard", true, 'a[href="/portfolio"].group'],
  ];
  const browser = await chromium.launch();
  const open = async (theme, signedIn, extra = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 3, colorScheme: theme, timezoneId: "Asia/Kolkata", locale: "en-IN", ...extra });
    if (signedIn) await ctx.addCookies(SESSION);
    await ctx.addInitScript((t) => { try { localStorage.setItem("theme", t); } catch {} }, theme);
    const page = await ctx.newPage();
    await page.route(/\/_vercel\/|accounts\.google\.com|challenges\.cloudflare\.com/, (r) => r.abort());
    return { ctx, page };
  };
  for (const theme of ["light", "dark"]) {
    for (const [name, path, signedIn, sel] of TARGETS) {
      const { ctx, page } = await open(theme, signedIn);
      try {
        try { await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 45000 }); } catch {}
        await page.waitForTimeout(2500);
        const el = page.locator(sel).first();
        await el.scrollIntoViewIfNeeded();
        await page.mouse.move(5, 5);
        await page.waitForTimeout(400);
        const b = await el.boundingBox();
        const pad = 20;
        const clip = { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), width: b.width + pad * 2, height: b.height + pad * 2 };
        await page.screenshot({ path: `${OUT}/${name}-${theme}-rest.png`, clip });
        await el.hover();
        await page.waitForTimeout(500);
        await page.screenshot({ path: `${OUT}/${name}-${theme}-hover.png`, clip });
        console.log(`${name} ${theme} ok`);
      } catch (e) {
        console.log(`${name} ${theme} failed: ${e.message}`);
      }
      await ctx.close();
    }
    // The clip: rest, hover, leave, hover again, on the For agents button.
    const dir = `${OUT}/video-${theme}`;
    const { ctx, page } = await open(theme, false, { deviceScaleFactor: 1, viewport: { width: 1000, height: 600 }, recordVideo: { dir, size: { width: 1000, height: 600 } } });
    try {
      try { await page.goto(BASE + "/", { waitUntil: "networkidle", timeout: 45000 }); } catch {}
      await page.waitForTimeout(2000);
      const el = page.locator('a[aria-label="Foursight for agents"]').first();
      await el.scrollIntoViewIfNeeded();
      const b = await el.boundingBox();
      await page.mouse.move(b.x - 120, b.y + b.height / 2);
      await page.waitForTimeout(900);
      for (let i = 0; i < 3; i++) {
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
        await page.waitForTimeout(900);
        await page.mouse.move(b.x + b.width + 120, b.y + b.height / 2, { steps: 12 });
        await page.waitForTimeout(900);
      }
      await page.close();
      const video = fs.readdirSync(dir).find((f) => f.endsWith(".webm"));
      const pad = 40;
      const crop = [Math.round(b.width + pad * 2), Math.round(b.height + pad * 2), Math.round(b.x - pad), Math.round(b.y - pad)].map((n) => n - (n % 2));
      try {
        execFileSync("ffmpeg", ["-y", "-i", `${dir}/${video}`, "-vf", `crop=${crop.join(":")},scale=iw*3:ih*3:flags=lanczos`, "-pix_fmt", "yuv420p", "-c:v", "libx264", "-crf", "18", `${OUT}/agents-button-${theme}.mp4`]);
        fs.rmSync(dir, { recursive: true });
      } catch (e) {
        console.log("ffmpeg failed, keeping the webm", e.message);
      }
    } catch (e) {
      console.log(`clip ${theme} failed: ${e.message}`);
    }
    await ctx.close();
  }
  await browser.close();
}
