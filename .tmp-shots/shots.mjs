// Temporary: screenshots of the search opening speed and the shortcut badge. Removed before merge.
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
const log = (...a) => console.log("T", ...a);
async function ctxFor(w, h, theme) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 768 ? 2 : 1, isMobile: w < 768, hasTouch: w < 1024 });
  await ctx.addCookies([{ name: "token", value: token, url: "http://localhost:3000" }, { name: "username", value: "harsh", url: "http://localhost:3000" }]);
  await ctx.addInitScript((t) => localStorage.setItem("theme", t), theme);
  await ctx.addInitScript(() => {
    window.__t = [];
    const mark = (e) => { window.__t0 = performance.now(); window.__ev = e.type; };
    addEventListener("pointerdown", mark, true);
    addEventListener("keydown", (e) => { if (e.key.toLowerCase() === "k") mark(e); }, true);
    new MutationObserver(() => {
      const d = document.querySelector('[role="dialog"][aria-label="Search stocks"]');
      if (d && !window.__seen) { window.__seen = true; window.__t.push([window.__ev, Math.round(performance.now() - window.__t0)]); }
      if (!d) window.__seen = false;
    }).observe(document.documentElement, { childList: true, subtree: true });
  });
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
  return ctx;
}
const timeOpen = async (page, trigger) => {
  const loaded = await page.evaluate(() => performance.getEntriesByType("resource").filter((r) => r.name.includes("/_next/static/chunks/")).length);
  const t0 = Date.now();
  await trigger();
  await page.locator('[role="dialog"][aria-label="Search stocks"]').waitFor({ state: "attached", timeout: 10000 });
  const outer = Date.now() - t0;
  await page.waitForTimeout(100);
  const inner = await page.evaluate(() => JSON.stringify(window.__t.slice(-1)));
  const after = await page.evaluate(() => performance.getEntriesByType("resource").filter((r) => r.name.includes("/_next/static/chunks/")).length);
  return `playwright ${outer}ms, in page ${inner}, chunks before ${loaded} after ${after}`;
};
for (const theme of ["light", "dark"]) {
  const ctx = await ctxFor(1440, 900, theme);
  const page = await ctx.newPage();
  await page.goto("http://localhost:3000/dashboard", { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${OUT}/bar-1440-${theme}.jpg`, type: "jpeg", quality: 85, clip: { x: 820, y: 0, width: 620, height: 64 } });
  await page.screenshot({ path: `${OUT}/bar-1440-${theme}-x2.jpg`, type: "jpeg", quality: 90, clip: { x: 860, y: 8, width: 320, height: 48 }, scale: "device" });
  log(1440, theme, "click open ms", await timeOpen(page, () => page.click('a[href="/search"]:visible')), "url", page.url());
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/open-1440-${theme}.jpg`, type: "jpeg", quality: 75 });
  await page.keyboard.press("Escape");
  await page.waitForTimeout(700);
  log("after Esc dialogs", await page.locator('[role="dialog"]').count(), "url", page.url());
  log("ctrl+k open ms", await timeOpen(page, () => page.keyboard.press("Control+k")));
  await page.keyboard.type("infy");
  await page.waitForTimeout(200);
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/stocks\//, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800);
  log("after Enter url", page.url(), "dialogs", await page.locator('[role="dialog"]').count());
  await page.goBack();
  await page.waitForTimeout(1500);
  log("after back url", page.url(), "dialogs", await page.locator('[role="dialog"]').count());
  await ctx.close();
}
{
  const ctx = await ctxFor(390, 844, "light");
  const page = await ctx.newPage();
  await page.goto("http://localhost:3000/dashboard", { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(3500);
  log(390, "tap open ms", await timeOpen(page, () => page.tap('header a[aria-label="Search stocks"]')), "url", page.url());
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/open-390.jpg`, type: "jpeg", quality: 70 });
  await page.goBack();
  await page.waitForTimeout(900);
  log("phone after back url", page.url(), "dialogs", await page.locator('[role="dialog"]').count());
  // Stock page app bar search
  await page.goto("http://localhost:3000/stocks/TCS", { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2500);
  log("stock appbar open ms", await timeOpen(page, () => page.tap('.app-bar a[aria-label="Search stocks"]')), "url", page.url());
  await page.goBack();
  await page.waitForTimeout(900);
  log("stock after back url", page.url(), "dialogs", await page.locator('[role="dialog"]').count());
  await ctx.close();
}
for (const f of fs.readdirSync(OUT)) console.log("SHOT", f, fs.readFileSync(`${OUT}/${f}`).toString("base64"));
await browser.close();
