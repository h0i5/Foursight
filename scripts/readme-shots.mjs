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
  const { chromium } = await import("playwright");
  const sharp = (await import("sharp")).default;
  const BASE = process.argv[2] || "http://localhost:3000";
  const OUT = process.argv[3] || "screenshots";
  fs.mkdirSync(OUT, { recursive: true });

  // [name, path, signed in, devices], as the README uses them.
  const PAGES = [
    ["menu", "/dashboard", true, ["phone", "desktop"]],
    ["steps", "/dashboard", true, ["phone"]],
    ["settings", "/settings", true, ["phone"]],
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

  const browser = await chromium.launch();
  for (const [name, path, signedIn, devices] of PAGES) {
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
        let png;
        if (name === "steps") {
          await page.getByRole("button", { name: "Account" }).first().click();
          await page.waitForTimeout(900);
          await page.locator('[role="menu"] button[role="menuitem"]').first().click();
          await page.waitForTimeout(1200);
          png = await page.screenshot();
        } else if (name === "settings") {
          png = await page.screenshot({ fullPage: true });
        } else if (name === "menu") {
          const btn = page.getByRole("button", { name: "Account" }).first();
          const menu = page.locator('[role="menu"]').first();
          await btn.click();
          await page.waitForTimeout(900);
          const b = await menu.boundingBox();
          const vw = d.viewport.width;
          const x = Math.max(0, Math.floor(b.x - 40));
          png = await page.screenshot({ clip: { x, y: 0, width: vw - x, height: Math.min(d.viewport.height, Math.ceil(b.y + b.height + 40)) } });
          const sizes = await page.evaluate(() => {
            const m = document.querySelector('[role="menu"]');
            const r = m.getBoundingClientRect();
            const rows = [...m.querySelectorAll('a,[role="menuitemcheckbox"],:scope > div.group')].map((el) => Math.round(el.getBoundingClientRect().height));
            return { width: Math.round(r.width), height: Math.round(r.height), radius: getComputedStyle(m).borderTopLeftRadius, rows };
          });
          // Outside press: tap/click on plain page well away from the menu, then Escape.
          const open = () => page.evaluate(() => document.querySelector('button[aria-haspopup="menu"]')?.getAttribute("aria-expanded") === "true");
          const check = async () => {
            const before = await open();
            if (d.hasTouch) await page.touchscreen.tap(20, d.viewport.height - 200);
            else await page.mouse.click(40, d.viewport.height - 200);
            await page.waitForTimeout(400);
            const afterOutside = await open();
            await page.evaluate(() => document.querySelector('button[aria-haspopup="menu"]').click());
            await page.waitForTimeout(400);
            const reopened = await open();
            await page.keyboard.press("Escape");
            await page.waitForTimeout(400);
            const afterEsc = await open();
            const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
            return `openBefore=${before} openAfterOutsidePress=${afterOutside} reopened=${reopened} openAfterEscape=${afterEsc} focusAfterEscape=${focused}`;
          };
          let result = await check().catch((e) => "check failed: " + e.message.split("\n")[0]);
          // Tap-through: open the menu, press a link outside it, and see whether the page moved.
          const through = async () => {
            await page.evaluate(() => document.querySelector('button[aria-haspopup="menu"]').click());
            await page.waitForTimeout(500);
            const link = page.locator('a[href="/watchlist"]:not([role=menuitem]):visible, a[href="/topmovers"]:not([role=menuitem]):visible').first();
            const href = await link.getAttribute("href");
            const b = await link.boundingBox();
            const before = page.url();
            if (d.hasTouch) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
            else await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
            await page.waitForTimeout(1200);
            const firstUrl = page.url();
            const menuOpen = await open();
            if (d.hasTouch) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
            else await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
            await page.waitForTimeout(2000);
            return `link=${href} urlUnchangedAfterFirstPress=${firstUrl === before} menuOpenAfterFirstPress=${menuOpen} secondPressNavigated=${page.url() !== before}`;
          };
          result += " | " + (await through().catch((e) => "through failed: " + e.message.split("\n")[0]));
          fs.appendFileSync(`${OUT}/menu-checks.txt`, `${device} ${theme}: ${JSON.stringify(sizes)} ${result}\n`);
        } else {
          png = await page.screenshot();
        }
        const file = `${OUT}/${name}-${device}-${theme}.webp`;
        await (name !== "steps" ? sharp(png) : sharp(png).resize({ width: d.width })).webp({ quality: 82, effort: 6 }).toFile(file);
        console.log(`${file}  ${Math.round(fs.statSync(file).size / 1024)} KB`);
        await ctx.close();
      }
    }
  }
  await browser.close();
}
