// Temporary: screenshots of after-hours orders for review, with sample data. Removed before merge.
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
const shots = [
  [390, 844, "dark", "/portfolio/orders"], [390, 844, "light", "/portfolio/orders"], [1440, 900, "dark", "/portfolio/orders"], [1440, 900, "light", "/portfolio/orders"],
  [390, 844, "dark", "/portfolio"], [360, 760, "dark", "/portfolio"], [390, 844, "light", "/portfolio"], [390, 844, "dark", "/stocks/ITC"], [390, 844, "dark", "menu"], [1440, 900, "light", "/portfolio"], [1440, 900, "dark", "/portfolio"],
];
for (const [w, h, theme, path] of shots) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 768 ? 2 : 1, isMobile: w < 768, hasTouch: w < 1024 });
  await ctx.addCookies([{ name: "token", value: token, url: "http://localhost:3000" }, { name: "username", value: "harsh", url: "http://localhost:3000" }]);
  await ctx.addInitScript((t) => localStorage.setItem("theme", t), theme);
  let deleted = 0, pendingReads = 0;
  await ctx.route(FAKE + "**", async (route) => {
    const url = route.request().url();
    const m = route.request().method();
    const cors = { "access-control-allow-origin": "http://localhost:3000", "access-control-allow-credentials": "true", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (m === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (url.includes("/me/pending")) {
      if (m === "DELETE") { deleted++; return route.fulfill({ status: 200, json: { ok: true }, headers: cors }); }
      pendingReads++;
      return route.fulfill({ json: pending, headers: cors });
    }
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
  const name = `${path === "menu" ? "menu" : path.replace(/\//g, "_")}-${w}-${theme}`;
  await page.goto("http://localhost:3000" + (path === "menu" ? "/dashboard" : path), { waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(4000);
  if (path === "menu") {
    console.log("T reads before menu", pendingReads);
    await page.click('button[aria-label="Account"]');
    await page.waitForTimeout(1200);
    await page.locator('[role="menu"]').screenshot({ path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 75 });
    console.log("T menu text", JSON.stringify(await page.locator('[role="menu"] a').first().innerText()), "reads", pendingReads);
  } else {
    await page.screenshot({ path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 70, fullPage: path.startsWith("/portfolio") });
  }
  if (path === "/portfolio/orders" && w === 390 && theme === "dark") {
    await page.locator('section[aria-label="After-hours orders"] button', { hasText: "Cancel" }).first().click();
    await page.waitForTimeout(800);
    console.log("T after cancel", deleted, JSON.stringify(await page.locator('section[aria-label="After-hours orders"]').innerText()));
    await page.getByRole("radio", { name: "Sold" }).click().catch(async () => page.getByText("Sold", { exact: true }).click());
    await page.waitForTimeout(500);
    console.log("T sold filter", JSON.stringify(await page.locator('section[aria-label="After-hours orders"]').innerText().catch(() => "none")));
  }
  await ctx.close();
}
for (const f of fs.readdirSync(OUT)) console.log("SHOT", f, fs.readFileSync(`${OUT}/${f}`).toString("base64"));
await browser.close();
