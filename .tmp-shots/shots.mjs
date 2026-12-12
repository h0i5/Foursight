// Temporary: before-and-after phone screenshots of the type scale for review, with sample data. Removed before merge.
import { chromium } from "playwright";
import fs from "node:fs";
const OUT = process.argv[2] || "shots";
fs.mkdirSync(OUT, { recursive: true });
const REAL = "https://foursight-backend.harshiyer.workers.dev/api/";
const FAKE = "https://api.invalid/api/";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const token = `${b64({ alg: "HS256" })}.${b64({ username: "harsh", exp: 4102444800 })}.x`;
const ago = (m) => new Date(Date.now() - m * 60000).toISOString();
const pending = { queueing: true, orders: [
  { id: 9, symbol: "ITC", side: "BUY", quantity: 5, status: "queued", reason: null, pricePaise: null, createdAt: ago(20), doneAt: null },
  { id: 8, symbol: "SBIN", side: "SELL", quantity: 2, status: "queued", reason: null, pricePaise: null, createdAt: ago(30), doneAt: null },
  { id: 7, symbol: "TVSMOTOR", side: "BUY", quantity: 12, status: "filled", reason: null, pricePaise: 448000, createdAt: ago(900), doneAt: ago(240) },
  { id: 6, symbol: "SUZLON", side: "BUY", quantity: 4000, status: "rejected", reason: "insufficient_funds", pricePaise: 6000, createdAt: ago(900), doneAt: ago(240) },
  { id: 5, symbol: "TATACONSUM", side: "SELL", quantity: 3, status: "cancelled", reason: null, pricePaise: null, createdAt: ago(1000), doneAt: ago(950) },
  { id: 4, symbol: "INFY", side: "BUY", quantity: 1, status: "filled", reason: null, pricePaise: 150000, createdAt: ago(5000), doneAt: ago(4000) },
] };
const orders = { orders: [
  { id: 30, symbol: "TVSMOTOR", side: "BUY", quantity: 12, pricePaise: 448000, executedAt: ago(240) },
  { id: 29, symbol: "SOLARINDS", side: "BUY", quantity: 2, pricePaise: 1731400, executedAt: ago(1500) },
], nextBefore: null };
const H = [["TVSMOTOR", 12, 4480, 4480, 40], ["SOLARINDS", 2, 17314, 20025, 120], ["ITC", 100, 322, 305.5, 2], ["UNITDSPR", 12, 1416.67, 1490, 8], ["TATACONSUM", 12, 1050, 1080, 6], ["SBIN", 14, 833.57, 868.06, 9], ["SUZLON", 26, 61.04, 60, -1]];
const account = { scrips: H.map(([s, q, b]) => ({ scrip: s, quantity: q, buyPrice: b })), orderBook: [], spentCash: 163445, remainingCash: 86555 };
const profit = { overallProfit: 5467.8, profitArray: H.map(([s, q, b, l, d]) => ({ scrip: s, ltp: l, profit: (l - b) * q, profitPerShare: l - b, dayChange: d, dayChangePerc: (d / l) * 100 })) };
const browser = await chromium.launch();
const pages = [["/portfolio", true], ["/stocks/ITC", true], ["/dashboard", true], ["/", false], ["/portfolio/orders", true], ["/watchlist", true]];
const TIGHT = `:root{--text-xs:.71875rem;--lh-xs:1rem;--text-sm:.78125rem;--lh-sm:1.0625rem;--text-base:.875rem;--lh-base:1.25rem;--text-lg:1rem;--lh-lg:1.375rem;--text-xl:1.125rem;--lh-xl:1.5rem;--text-2xl:1.25rem;--lh-2xl:1.625rem;--text-3xl:1.5rem;--lh-3xl:1.875rem;--text-4xl:1.75rem;--lh-4xl:2.125rem}.big-num{font-size:clamp(1.625rem,8vw,2rem)!important}`;
for (const [port, tag] of [[3001, "before"], [3000, "after"], [3000, "tight"]]) {
  for (const [w, h] of [[390, 844], [360, 760]]) {
    for (const [path, auth] of pages) {
      if (w === 360 && !["/portfolio", "/stocks/ITC"].includes(path)) continue;
      if (!["/portfolio", "/stocks/ITC", "/dashboard", "/"].includes(path)) continue;
      const origin = `http://localhost:${port}`;
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      if (auth) await ctx.addCookies([{ name: "token", value: token, url: origin }, { name: "username", value: "harsh", url: origin }]);
      await ctx.addInitScript(() => localStorage.setItem("theme", "dark"));
      if (tag === "tight") await ctx.addInitScript((css) => document.addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st); }), TIGHT);
      await ctx.route(FAKE + "**", async (route) => {
        const url = route.request().url();
        const m = route.request().method();
        const cors = { "access-control-allow-origin": origin, "access-control-allow-credentials": "true", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
        if (m === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
        if (url.includes("/me/pending")) return route.fulfill({ json: pending, headers: cors });
        if (url.includes("/me/orders")) return route.fulfill({ json: orders, headers: cors });
        if (url.includes("getAccountDetails")) return route.fulfill({ json: account, headers: cors });
        if (url.includes("getAccountProfit")) return route.fulfill({ json: profit, headers: cors });
        if (url.includes("getWatchList")) return route.fulfill({ json: { watchlist: ["ITC", "SBIN", "INFY", "TCS"] }, headers: cors });
        try {
          const res = await route.fetch({ url: url.replace(FAKE, REAL) });
          await route.fulfill({ response: res, headers: { ...res.headers(), ...cors } });
        } catch { await route.abort(); }
      });
      const page = await ctx.newPage();
      await page.goto(origin + path, { waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {});
      await page.waitForTimeout(5000);
      const name = `${tag}${path === "/" ? "_landing" : path.replace(/\//g, "_")}-${w}`;
      await page.screenshot({ path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 62, fullPage: true });
      const m = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, over: document.documentElement.scrollWidth - innerWidth, body: getComputedStyle(document.body).fontSize }));
      console.log("T", name, JSON.stringify(m));
      await ctx.close();
    }
  }
}
for (const f of fs.readdirSync(OUT)) console.log("SHOT", f, fs.readFileSync(`${OUT}/${f}`).toString("base64"));
await browser.close();
