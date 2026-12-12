// Temporary: screenshots of the portfolio header for review, with sample account data. Removed before merge.
import { chromium } from "playwright";
import fs from "node:fs";
const OUT = process.argv[2] || "shots";
fs.mkdirSync(OUT, { recursive: true });
const REAL = "https://foursight-backend.harshiyer.workers.dev/api/v1";
const FAKE = "https://api.invalid/api/v1";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const token = `${b64({ alg: "HS256" })}.${b64({ username: "harsh", exp: 4102444800 })}.x`;
const H = [["TVSMOTOR", 12, 4300, 4480, 40], ["SOLARINDS", 3, 13000, 13370, 120], ["ITC", 73, 410, 418.2, 3], ["UNITDSPR", 12, 1400, 1420, 8], ["TATACONSUM", 12, 1130, 1150, 6], ["SBIN", 14, 960, 985, 9], ["SUZLON", 1, 60, 58, -1]];
const account = { scrips: H.map(([s, q, b]) => ({ scrip: s, quantity: q, buyPrice: b })), orderBook: [], spentCash: 163445, remainingCash: 86555 };
const profit = { overallProfit: 5467.8, profitArray: H.map(([s, q, b, l, d]) => ({ scrip: s, ltp: l, profit: (l - b) * q, profitPerShare: l - b, dayChange: d, dayChangePerc: (d / l) * 100 })) };
const browser = await chromium.launch();
for (const [w, h] of [[390, 844], [1440, 900]]) {
  for (const theme of ["light", "dark"]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 768 ? 2 : 1, isMobile: w < 768, hasTouch: w < 1024 });
    await ctx.addCookies([{ name: "token", value: token, url: "http://localhost:3000" }, { name: "username", value: "harsh", url: "http://localhost:3000" }]);
    await ctx.addInitScript((t) => localStorage.setItem("theme", t), theme);
    await ctx.route(FAKE + "/**", async (route) => {
      const url = route.request().url();
      const cors = { "access-control-allow-origin": "http://localhost:3000", "access-control-allow-credentials": "true", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
      if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
      if (url.includes("getAccountDetails")) return route.fulfill({ json: account, headers: cors });
      if (url.includes("getAccountProfit")) return route.fulfill({ json: profit, headers: cors });
      try {
        const res = await route.fetch({ url: url.replace(FAKE, REAL) });
        await route.fulfill({ response: res, headers: { ...res.headers(), ...cors } });
      } catch { await route.abort(); }
    });
    const page = await ctx.newPage();
    await page.goto("http://localhost:3000/portfolio", { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(4000);
    await page.waitForTimeout(1500);
    await page.click('button[aria-label="Account"]');
    await page.waitForTimeout(400);
    const items = page.locator('[role="menu"] [role^="menuitem"]');
    await items.first().hover();
    await page.waitForTimeout(300);
    const clip = { x: 0, y: 0, width: w, height: w < 768 ? 520 : 480 };
    await page.screenshot({ path: `${OUT}/menu-${w}-${theme}-first.jpg`, type: "jpeg", quality: 80, clip });
    await items.last().hover();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/menu-${w}-${theme}-last.jpg`, type: "jpeg", quality: 80, clip });
    console.log(w, theme, "menu", JSON.stringify(await page.locator('[role="menu"]').boundingBox()), "first", JSON.stringify(await items.first().boundingBox()));
    await ctx.close();
  }
}
for (const f of fs.readdirSync(OUT)) console.log("SHOT", f, fs.readFileSync(`${OUT}/${f}`).toString("base64"));
await browser.close();
