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

// Preview answers for the agents branch: made-up names, nothing from a real account.
const isoAgo = (min) => new Date(Date.now() - min * 60000).toISOString();
const BOARD = [
  ["asha", "Asha K", 6.42, 1605000, 14], ["dev_t", "Dev T", 4.81, 1202500, 9], ["demo", "Demo Trader", 3.12, 780000, 6],
  ["nik", "Nikhil", 2.75, 687500, 21], ["meera", "Meera S", 1.96, 490000, 4], ["kabir", "Kabir", 1.4, 350000, 7],
  ["riya", "Riya", 0.88, 220000, 3], ["arjun", "Arjun P", 0.31, 77500, 11], ["sana", "Sana", -0.42, -105000, 5],
  ["vik", "Vikram", -1.1, -275000, 8], ["tara", "Tara", -2.35, -587500, 13], ["om", "Om", -3.9, -975000, 2],
].map(([handle, name, returnPct, pnlPaise, trades], i) => ({ rank: i + 1, handle, name, returnPct, pnlPaise, trades }));
const PREVIEW = {
  "/leaderboard": () => ({ ready: true, span: "week", period: "W:2026-W50", startedAt: isoAgo(5 * 1440), computedAt: isoAgo(90), count: BOARD.length, medianPct: 0.6, rows: BOARD }),
  "/me/leaderboard": () => ({ ready: true, period: "W:2026-W50", count: BOARD.length, row: BOARD[2], reason: null }),
  "/oauth/requests/test": () => ({ app: { name: "Claude", domain: "claude.ai", verified: true, uri: null }, redirectHost: "claude.ai", localApp: false, scopes: ["read", "trade"], decided: false, expiresAt: isoAgo(-10) }),
  "/me/connections": () => ({
    apps: [],
    keys: [{ id: 1, name: "Backtest script", prefix: "fsk_3f9a", scopes: ["read"], createdAt: isoAgo(6 * 1440), lastUsedAt: isoAgo(300) }],
    limits: { keys: 5, apiOrdersPerDay: 200 },
  }),
};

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
      if (PREVIEW[path]) {
        res.writeHead(200, { ...cors, "content-type": "application/json" });
        return res.end(JSON.stringify(PREVIEW[path]()));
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
  // Preview of the agents branch. A fifth field of true takes the whole page.
  const PAGES = [
    ["card-tiles", "/dashboard?card=tiles", true, ["desktop", "phone"], true],
    ["card-chat", "/dashboard?card=chat", true, ["desktop", "phone"], true],
  ];
  const DEVICES = {
    desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, width: 1600 },
    phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, width: 780, isMobile: true, hasTouch: true },
  };
  const ONLY = new Set(["card-tiles", "card-chat", "card-close"]);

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
  for (const [name, path, signedIn, devices, full] of PAGES) {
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
        const png = await page.screenshot({ fullPage: !!full });
        const file = `${OUT}/${name}-${device}-${theme}.webp`;
        await sharp(png).resize({ width: d.width }).webp({ quality: 82, effort: 6 }).toFile(file);
        console.log(`${file}  ${Math.round(fs.statSync(file).size / 1024)} KB`);
        await ctx.close();
      }
    }
  }

  // Close-ups of each card, light and dark, at 3x.
  for (const look of ["tiles", "chat"]) for (const theme of ["light", "dark"]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, colorScheme: theme, timezoneId: "Asia/Kolkata", locale: "en-IN" });
    await ctx.addCookies(SESSION);
    await ctx.addInitScript((t) => { try { localStorage.setItem("theme", t); } catch {} }, theme);
    const page = await ctx.newPage();
    await page.route(/\/_vercel\/|accounts\.google\.com|challenges\.cloudflare\.com/, (r) => r.abort());
    try { await page.goto(BASE + "/dashboard?card=" + look, { waitUntil: "networkidle", timeout: 45000 }); } catch {}
    await page.waitForTimeout(3000);
    const el = page.locator("[data-agent-card]");
    await el.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    const file = `${OUT}/closeup-${look}-${theme}.webp`;
    await sharp(await el.screenshot()).webp({ quality: 88, effort: 6 }).toFile(file);
    console.log(file);
    await ctx.close();
  }

  // The account menu opened, signed in.
  for (const device of ONLY.has("menu") ? ["desktop", "phone"] : []) {
    const d = DEVICES[device];
    const ctx = await browser.newContext({ viewport: d.viewport, deviceScaleFactor: d.deviceScaleFactor, isMobile: d.isMobile ?? false, hasTouch: d.hasTouch ?? false, colorScheme: "light", timezoneId: "Asia/Kolkata", locale: "en-IN" });
    await ctx.addCookies(SESSION);
    await ctx.addInitScript(() => { try { localStorage.setItem("theme", "light"); } catch {} });
    const page = await ctx.newPage();
    await page.route(/\/_vercel\/|accounts\.google\.com|challenges\.cloudflare\.com/, (r) => r.abort());
    try { await page.goto(BASE + "/dashboard", { waitUntil: "networkidle", timeout: 45000 }); } catch {}
    await page.waitForTimeout(2500);
    await page.getByRole("button", { name: "Account" }).click();
    await page.waitForTimeout(700);
    const file = `${OUT}/menu-${device}-light.webp`;
    await sharp(await page.screenshot()).resize({ width: d.width }).webp({ quality: 82, effort: 6 }).toFile(file);
    console.log(file);
    await ctx.close();
  }

  // Interaction shots: the prompt opened, and each app's code block under "Or connect it yourself".
  for (const theme of ["light", "dark"]) {
    for (const device of ["desktop", "phone"]) {
      if (ONLY && !ONLY.has("agents-extra")) break;
      const d = DEVICES[device];
      const ctx = await browser.newContext({ viewport: d.viewport, deviceScaleFactor: d.deviceScaleFactor, isMobile: d.isMobile ?? false, hasTouch: d.hasTouch ?? false, colorScheme: theme });
      await ctx.addInitScript((t) => { try { localStorage.setItem("theme", t); } catch {} }, theme);
      const page = await ctx.newPage();
      await page.route(/\/_vercel\/|accounts\.google\.com|challenges\.cloudflare\.com/, (r) => r.abort());
      try { await page.goto(BASE + "/agents", { waitUntil: "networkidle", timeout: 45000 }); } catch {}
      await page.waitForTimeout(2500);
      const save = async (png, name) => {
        const file = `${OUT}/${name}-${device}-${theme}.webp`;
        await sharp(png).resize({ width: d.width }).webp({ quality: 82, effort: 6 }).toFile(file);
        console.log(file);
      };
      const more = page.getByRole("button", { name: /Show the whole prompt/ });
      await more.scrollIntoViewIfNeeded();
      await more.click();
      await page.waitForTimeout(900);
      await save(await page.locator("#agent-prompt").locator("xpath=../..").screenshot(), "prompt-open");
      for (const tab of ["Cursor", "Claude Code", "Others"]) {
        const b = page.locator('button[role="radio"]').filter({ has: page.getByText(tab, { exact: true }) }).first();
        await b.click();
        await page.waitForTimeout(400);
        await b.evaluate((el) => el.scrollIntoView({ block: "start" }));
        await page.mouse.wheel(0, -60);
        await page.waitForTimeout(500);
        await save(await page.screenshot(), `code-${tab.toLowerCase().replace(" ", "")}`);
      }
      await ctx.close();
    }
  }

  // Short recordings: /agents with the pointer moving and the prompt opening and closing,
  // and the three button looks in motion. Committed as webm.
  if (ONLY.has("clips")) {
    const rec = async (name, path, act) => {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: "light", recordVideo: { dir: `${OUT}/rec-${name}`, size: { width: 1280, height: 800 } } });
      const page = await ctx.newPage();
      await page.route(/\/_vercel\/|accounts\.google\.com|challenges\.cloudflare\.com/, (r) => r.abort());
      await page.goto(BASE + path, { waitUntil: "domcontentloaded" });
      await act(page);
      const v = page.video();
      await ctx.close();
      fs.renameSync(await v.path(), `${OUT}/clip-${name}.webm`);
      fs.rmSync(`${OUT}/rec-${name}`, { recursive: true, force: true });
      console.log(`${OUT}/clip-${name}.webm`);
    };
    const glide = async (page, pts, steps = 28) => {
      for (const [x, y] of pts) { await page.mouse.move(x, y, { steps }); await page.waitForTimeout(120); }
    };
    await rec("agents", "/agents", async (page) => {
      await page.waitForTimeout(2600);
      await glide(page, [[640, 420], [300, 200], [220, 330], [980, 180], [1080, 330], [640, 140], [640, 420]]);
      await page.waitForTimeout(400);
      const more = page.getByRole("button", { name: /Show the whole prompt/ });
      await more.scrollIntoViewIfNeeded();
      await page.waitForTimeout(700);
      await more.click();
      await page.waitForTimeout(1300);
      await page.getByRole("button", { name: /Show less/ }).click();
      await page.waitForTimeout(1300);
      await page.mouse.wheel(0, 900);
      await page.waitForTimeout(1500);
    });
    await rec("buttons", "/preview-buttons", async (page) => {
      await page.waitForTimeout(7000);
    });
  }
  await browser.close();
}
