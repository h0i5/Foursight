// Temporary: before-and-after desktop Portfolio for review, with sample data. Removed before merge.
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
  { id: 28, symbol: "ITC", side: "BUY", quantity: 100, pricePaise: 32200, executedAt: ago(9000) },
  { id: 27, symbol: "SBIN", side: "BUY", quantity: 14, pricePaise: 83357, executedAt: ago(9100) },
  { id: 26, symbol: "UNITDSPR", side: "BUY", quantity: 12, pricePaise: 141667, executedAt: ago(9200) },
  { id: 25, symbol: "SUZLON", side: "BUY", quantity: 26, pricePaise: 6104, executedAt: ago(9300) },
], nextBefore: null };
const H = [["TVSMOTOR", 12, 4480, 4480, 40], ["SOLARINDS", 2, 17314, 20025, 120], ["ITC", 100, 322, 305.5, 2], ["UNITDSPR", 12, 1416.67, 1490, 8], ["TATACONSUM", 12, 1050, 1080, 6], ["SBIN", 14, 833.57, 868.06, 9], ["SUZLON", 26, 61.04, 60, -1]];
const account = { scrips: H.map(([s, q, b]) => ({ scrip: s, quantity: q, buyPrice: b })), orderBook: [["SUZLON",26,61.04,9300],["UNITDSPR",12,1416.67,9200],["SBIN",14,833.57,9100],["ITC",100,322,9000],["SOLARINDS",2,17314,1500],["TVSMOTOR",12,4480,240]].map(([scrip, quantity, price, m]) => ({ scrip, quantity, price, type: "BUY", time: ago(m) })), spentCash: 163445, remainingCash: 86555 };
const profit = { overallProfit: 5467.8, profitArray: H.map(([s, q, b, l, d]) => ({ scrip: s, ltp: l, profit: (l - b) * q, profitPerShare: l - b, dayChange: d, dayChangePerc: (d / l) * 100 })) };
const browser = await chromium.launch();
const shots = [[1440, 900, "light"], [1440, 900, "dark"], [1280, 800, "light"], [390, 844, "dark"]];
for (const [port, tag] of [[3001, "before"], [3000, "after"]]) for (const [w, h, theme] of shots) {
  const origin = `http://localhost:${port}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 768 ? 2 : 1, isMobile: w < 768, hasTouch: w < 1024 });
  await ctx.addCookies([{ name: "token", value: token, url: origin }, { name: "username", value: "harsh", url: origin }]);
  await ctx.addInitScript((t) => localStorage.setItem("theme", t), theme);
  await ctx.route(FAKE + "**", async (route) => {
    const url = route.request().url();
    const m = route.request().method();
    const cors = { "access-control-allow-origin": origin, "access-control-allow-credentials": "true", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (m === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (url.includes("/me/pending")) return route.fulfill({ json: pending, headers: cors });
    if (url.includes("/me/orders")) return route.fulfill({ json: orders, headers: cors });
    if (url.includes("getAccountDetails")) return route.fulfill({ json: account, headers: cors });
    if (url.includes("getAccountProfit")) return route.fulfill({ json: profit, headers: cors });
    if (url.includes("getWatchList")) return route.fulfill({ json: { watchlist: [] }, headers: cors });
    try {
      const res = await route.fetch({ url: url.replace(FAKE, REAL) });
      await route.fulfill({ response: res, headers: { ...res.headers(), ...cors } });
    } catch { await route.abort(); }
  });
  const page = await ctx.newPage();
  await page.goto(origin + "/portfolio", { waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(5000);
  const name = `${tag}_portfolio-${w}-${theme}`;
  const wraps = await page.evaluate(() => [...document.querySelectorAll("span.whitespace-nowrap")].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > (e.closest("[class*=grid]")?.getBoundingClientRect().right ?? 1e9) + 1).length);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log("T", name, JSON.stringify({ h: await page.evaluate(() => document.documentElement.scrollHeight), over, wraps }));
  await page.screenshot({ path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 75, fullPage: true });
  await ctx.close();
}
for (const f of fs.readdirSync(OUT)) console.log("SHOT", f, fs.readFileSync(`${OUT}/${f}`).toString("base64"));
await browser.close();
