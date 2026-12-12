// Temporary: menu corner geometry and screenshots for review. Removed before merge.
import { chromium } from "playwright";
import fs from "node:fs";
const OUT = process.argv[2] || "shots";
fs.mkdirSync(OUT, { recursive: true });
const REAL = "https://foursight-backend.harshiyer.workers.dev/api/v1";
const FAKE = "https://api.invalid/api/v1";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const token = `${b64({ alg: "HS256" })}.${b64({ username: "harsh", exp: 4102444800 })}.x`;
const account = { scrips: [], orderBook: [], spentCash: 0, remainingCash: 250000 };
const browser = await chromium.launch();
for (const [w, h] of [[360, 760], [390, 844], [1440, 900]]) {
  for (const theme of ["light", "dark"]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: w < 768, hasTouch: w < 1024 });
    await ctx.addCookies([{ name: "token", value: token, url: "http://localhost:3000" }, { name: "username", value: "harsh", url: "http://localhost:3000" }]);
    await ctx.addInitScript((t) => localStorage.setItem("theme", t), theme);
    await ctx.route(FAKE + "/**", async (route) => {
      const url = route.request().url();
      const cors = { "access-control-allow-origin": "http://localhost:3000", "access-control-allow-credentials": "true", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
      if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
      if (url.includes("getAccountDetails")) return route.fulfill({ json: account, headers: cors });
      if (url.includes("getAccountProfit")) return route.fulfill({ json: { overallProfit: 0, profitArray: [] }, headers: cors });
      if (url.includes("getWatchList")) return route.fulfill({ json: { watchlist: [] }, headers: cors });
      try {
        const res = await route.fetch({ url: url.replace(FAKE, REAL) });
        await route.fulfill({ response: res, headers: { ...res.headers(), ...cors } });
      } catch { await route.abort(); }
    });
    const page = await ctx.newPage();
    await page.goto("http://localhost:3000/dashboard", { waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(2500);
    await page.click('button[aria-label="Account"]');
    await page.waitForTimeout(500);
    const g = await page.evaluate(() => {
      const m = document.querySelector('[role="menu"]');
      const r = m.getBoundingClientRect();
      const rows = [...m.children].filter((c) => c.offsetHeight > 2);
      const out = { radius: getComputedStyle(m).borderTopLeftRadius, rows: [] };
      for (const row of rows) {
        const ic = row.querySelector("span.rounded-full");
        const rr = row.getBoundingClientRect(), i = ic.getBoundingClientRect();
        out.rows.push({ h: rr.height, icon: i.width, top: i.top - rr.top, bottom: rr.bottom - i.bottom, left: i.left - r.left, right: r.right - i.right });
      }
      return out;
    });
    console.log("T", w, theme, JSON.stringify(g));
    const menu = page.locator('[role="menu"]');
    if (w >= 1024) await page.hover('[role="menu"] a >> nth=0');
    await menu.screenshot({ path: `${OUT}/menu-${w}-${theme}.png` });
    if (w >= 1024) { await page.hover('[role="menu"] a[href="/logout"]'); await page.waitForTimeout(300); await menu.screenshot({ path: `${OUT}/menu-${w}-${theme}-logout.png` }); }
    await ctx.close();
  }
}
for (const f of fs.readdirSync(OUT)) console.log("SHOT", f, fs.readFileSync(`${OUT}/${f}`).toString("base64"));
await browser.close();
