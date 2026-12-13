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

  // Logo depth preview: the header at real size, and the mark large, per level.
  const PAGES = [
    ["landing", "/", false, ["desktop", "phone"]],
    ["dashboard", "/dashboard", true, ["phone"]],
  ];
  const LEVELS = ["off", "subtle", "bold"];
  const DEVICES = {
    desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, width: 1600 },
    phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, width: 780, isMobile: true, hasTouch: true },
  };

  const b64url = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const TOKEN = `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({ username: "demo", clientID: "c-demo", email: "demo@example.com", exp: 4102444800 })}.sig`;
  const host = new URL(BASE).hostname;
  const SESSION = ["token", "clientID", "username", "email"].map((name, i) => ({
    name, value: [TOKEN, "c-demo", "demo", "demo@example.com"][i], domain: host, path: "/", sameSite: "Lax",
  }));

  const browser = await chromium.launch();
  for (const [name, path, signedIn, devices] of PAGES) {
    for (const device of devices) {
      const d = DEVICES[device];
      for (const theme of ["light", "dark"]) {
        const ctx = await browser.newContext({
          viewport: d.viewport, deviceScaleFactor: d.deviceScaleFactor, isMobile: d.isMobile ?? false,
          hasTouch: d.hasTouch ?? false, colorScheme: theme, timezoneId: "Asia/Kolkata", locale: "en-IN",
        });
        if (signedIn) await ctx.addCookies(SESSION);
        await ctx.addInitScript((t) => { try { localStorage.setItem("theme", t); } catch {} }, theme);
        const page = await ctx.newPage();
        await page.route(/\/_vercel\/|accounts\.google\.com|challenges\.cloudflare\.com/, (r) => r.abort());
        try { await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 45000 }); } catch {}
        await page.waitForTimeout(3000);
        for (const level of LEVELS) {
          await page.evaluate((l) => { if (l === "off") delete document.documentElement.dataset.logo; else document.documentElement.dataset.logo = l; }, level);
          await page.mouse.move(0, 0);
          await page.waitForTimeout(300);
          // The header at real size, cropped to the logo and name.
          try {
            const logo = page.locator("svg.logo-badge:visible").first();
            const b = await logo.boundingBox();
            if (b) {
              const clip = { x: Math.max(0, b.x - 16), y: Math.max(0, b.y - 14), width: device === "desktop" ? 220 : 180, height: b.height + 28 };
              const shot = await page.screenshot({ clip });
              const f = `${OUT}/logo-header-${name}-${device}-${theme}-${level}.webp`;
              await sharp(shot).webp({ quality: 92 }).toFile(f);
              console.log(f);
            }
          } catch (e) { console.log("header crop failed", e.message); }
          // The mark large: clones of the live logo at 48, 96 and 192 px on the page background.
          if (name === "landing" && device === "desktop") {
            await page.evaluate(() => {
              document.getElementById("logo-stage")?.remove();
              const src = document.querySelector("svg.logo-badge");
              const stage = document.createElement("div");
              stage.id = "logo-stage";
              stage.style.cssText = "position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;gap:56px;background:rgb(var(--background))";
              for (const s of [48, 96, 192]) {
                const c = src.cloneNode(true);
                c.setAttribute("width", s); c.setAttribute("height", s);
                stage.appendChild(c);
              }
              document.body.appendChild(stage);
            });
            await page.waitForTimeout(300);
            const shot = await page.screenshot({ clip: { x: 360, y: 300, width: 720, height: 300 } });
            const f = `${OUT}/logo-large-${theme}-${level}.webp`;
            await sharp(shot).webp({ quality: 92 }).toFile(f);
            console.log(f);
            await page.evaluate(() => document.getElementById("logo-stage")?.remove());
          }
        }
        await ctx.close();
      }
    }
  }

  // Home-screen icon: full-bleed square that the phone masks itself.
  const MARK = (ink, hole) => `<polyline points="20,70 40,50 54,66 80,38" fill="none" stroke="${ink}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><g fill="${ink}"><circle cx="50" cy="40" r="4.6"/><circle cx="59.5" cy="40" r="4.6"/><rect x="50" y="35.6" width="9.5" height="5"/><rect x="47.8" y="31.4" width="4.4" height="4.4"/><rect x="57.3" y="31.4" width="4.4" height="4.4"/></g><g fill="${hole}"><circle cx="50" cy="40.6" r="2"/><circle cx="59.5" cy="40.6" r="2"/></g>`;
  const icon = (level, scale, id) => {
    const s = level === "subtle" ? 0.6 : 1;
    const depth = level === "off" ? "" : `
      <rect width="100" height="100" fill="url(#${id}s)" opacity="${s}"/>
      ${level === "bold" ? `<rect width="100" height="100" fill="#fff" filter="url(#${id}g)"/>` : ""}
      <rect x="0.6" y="0.6" width="98.8" height="98.8" rx="22" fill="none" stroke="url(#${id}r)" stroke-width="1.2" opacity="${level === "subtle" ? 0.55 : 1}"/>`;
    const shadow = level === "bold" ? `<g transform="translate(${50 - 50 * scale} ${50 - 50 * scale + 2.2 * scale}) scale(${scale})">${MARK("rgba(0,0,0,0.28)", "transparent")}</g>` : "";
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%"><defs>
      <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.30"/><stop offset="0.55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.22"/></linearGradient>
      <linearGradient id="${id}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.75"/><stop offset="0.18" stop-color="#fff" stop-opacity="0"/><stop offset="0.82" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.35"/></linearGradient>
      <filter id="${id}g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.10 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
    </defs><rect width="100" height="100" fill="#037a68"/>${depth}${shadow}<g transform="translate(${50 - 50 * scale} ${50 - 50 * scale}) scale(${scale})">${MARK("#fff", "#037a68")}</g></svg>`;
  };
  for (const theme of ["light", "dark"]) {
    const bg = theme === "light" ? "linear-gradient(160deg,#cfe3f5,#f3d9e6)" : "linear-gradient(160deg,#10141c,#2a1d2c)";
    const fg = theme === "light" ? "#111" : "#eee";
    const col = (level) => `
      <div class="col"><div class="lab">${{ off: "Now", subtle: "Subtle", bold: "Bold" }[level]}</div>
        <div class="row">
          <div class="app"><div class="ios">${icon(level, 1, "i" + level)}</div><span>iPhone</span></div>
          <div class="app"><div class="and">${icon(level, 0.8, "a" + level)}</div><span>Android</span></div>
          <div class="app"><div class="sq">${icon(level, 0.8, "q" + level)}</div><span>Android</span></div>
        </div></div>`;
    const html = `<html><body style="margin:0;font:600 13px -apple-system,system-ui,sans-serif;background:${bg};color:${fg}">
      <style>.wrap{display:flex;gap:40px;padding:28px 36px}.lab{font-size:15px;margin-bottom:14px}.row{display:flex;gap:22px}
      .app{display:flex;flex-direction:column;align-items:center;gap:8px;font-weight:500;font-size:12px}
      .ios,.and,.sq{width:64px;height:64px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.18)}
      .ios{border-radius:15px}.and{border-radius:50%}.sq{border-radius:20px}</style>
      <div class="wrap">${["off", "subtle", "bold"].map(col).join("")}</div></body></html>`;
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 170 }, deviceScaleFactor: 3 });
    const page = await ctx.newPage();
    await page.setContent(html);
    await page.waitForTimeout(300);
    const shot = await page.screenshot();
    const f = `${OUT}/logo-homescreen-${theme}.webp`;
    await sharp(shot).webp({ quality: 92 }).toFile(f);
    console.log(f);
    // One big icon per level, at 512, for a close look.
    for (const level of ["off", "subtle", "bold"]) {
      await page.setViewportSize({ width: 180, height: 180 });
      await page.setContent(`<html><body style="margin:0;background:${bg}"><div style="width:180px;height:180px;border-radius:40px;overflow:hidden">${icon(level, 1, "b" + level)}</div></body></html>`);
      await page.waitForTimeout(150);
      const s2 = await page.screenshot();
      const f2 = `${OUT}/logo-icon-${theme}-${level}.webp`;
      await sharp(s2).webp({ quality: 92 }).toFile(f2);
      console.log(f2);
    }
    await ctx.close();
  }
  await browser.close();
}
