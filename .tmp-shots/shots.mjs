// Temporary: review screenshots and size-transition checks. Removed before merge.
import { chromium } from "playwright";
const REAL = "https://foursight-backend.harshiyer.workers.dev/api/v1";
const FAKE = "https://api.invalid/api/v1";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const token = `${b64({ alg: "HS256" })}.${b64({ username: "harsh", exp: 4102444800 })}.x`;
const account = { scrips: [{ scrip: "TCS", quantity: 10, buyPrice: 3500 }, { scrip: "ITC", quantity: 73, buyPrice: 410 }], orderBook: [], spentCash: 60000, remainingCash: 190000 };
const watch = Object.fromEntries([["INFY", 1620, 12], ["TCS", 3900, -30], ["HDFCBANK", 1710, 8]].map(([s, l, d], i) => [i, { symbol: s, ltp: l, dayChange: d, dayChangePerc: (d / (l - d)) * 100 }]));
const log = (...a) => console.log("T", ...a);
const shot = async (page, name, full = true) => console.log("SHOT", name, (await page.screenshot({ fullPage: full, type: "jpeg", quality: 70 })).toString("base64"));
const browser = await chromium.launch();
async function ctxFor(w, h, theme, signedIn = true) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 768 ? 2 : 1, isMobile: w < 768, hasTouch: w < 1024 });
  if (signedIn) await ctx.addCookies([{ name: "token", value: token, url: "http://localhost:3000" }, { name: "username", value: "harsh", url: "http://localhost:3000" }]);
  await ctx.addInitScript((t) => localStorage.setItem("theme", t), theme);
  await ctx.route(FAKE + "/**", async (route) => {
    const url = route.request().url();
    const cors = { "access-control-allow-origin": "http://localhost:3000", "access-control-allow-credentials": "true", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (url.includes("getAccountDetails")) return route.fulfill({ json: account, headers: cors });
    if (url.includes("getWatchList")) return route.fulfill({ json: watch, headers: cors });
    if (url.includes("removeWatchList")) return new Promise((r) => setTimeout(() => r(route.fulfill({ json: {}, headers: cors })), 50));
    try {
      const res = await route.fetch({ url: url.replace(FAKE, REAL) });
      await route.fulfill({ response: res, headers: { ...res.headers(), ...cors } });
    } catch { await route.abort(); }
  });
  return ctx;
}
const go = async (page, path) => { await page.goto("http://localhost:3000" + path, { waitUntil: "networkidle" }); await page.waitForTimeout(2500); };

for (const [w, h] of [[390, 844], [1440, 900]]) {
  for (const theme of ["light", "dark"]) {
    const ctx = await ctxFor(w, h, theme);
    const page = await ctx.newPage();
    await go(page, "/stocks/TCS");
    await shot(page, `stock-in-${w}-${theme}`);
    if (theme === "light") {
      await go(page, "/stocks");
      await shot(page, `explore-${w}`);
    }
    await ctx.close();
    if (theme === "light") {
      const out = await ctxFor(w, h, theme, false);
      const p2 = await out.newPage();
      await go(p2, "/stocks/TCS");
      await shot(p2, `stock-out-${w}`);
      await out.close();
    }
  }
}

// Account menu: animation, layout, theme switch.
for (const [w, h] of [[390, 844], [1440, 900]]) {
  for (const theme of ["light", "dark"]) {
    const ctx = await ctxFor(w, h, theme);
    const page = await ctx.newPage();
    await go(page, "/dashboard");
    const btn = page.getByRole("button", { name: "Account" });
    const menu = page.locator('[role="menu"]');
    log("menu closed visible", await menu.isVisible());
    await btn.click();
    const seq = [];
    for (let i = 0; i < 5; i++) { seq.push(await menu.evaluate((m) => getComputedStyle(m).opacity.slice(0, 4))); await page.waitForTimeout(40); }
    log(`menu ${w} ${theme} opening opacity`, seq.join(","));
    await page.waitForTimeout(300);
    await shot(page, `menu-${w}-${theme}`, false);
    if (w === 1440 && theme === "light") {
      await page.getByRole("tab", { name: "Dark" }).click();
      await page.waitForTimeout(600);
      log("html class after Dark", await page.evaluate(() => document.documentElement.className), "menu open", await menu.isVisible());
      await shot(page, "menu-after-dark", false);
    }
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    log("menu after Esc visible", await menu.isVisible());
    await ctx.close();
  }
}

// Search box height follows the results on laptops.
{
  const ctx = await ctxFor(1440, 900, "light");
  const page = await ctx.newPage();
  await go(page, "/dashboard");
  await page.keyboard.press("Control+k");
  await page.waitForTimeout(1500);
  const dlg = page.locator('[role="dialog"][aria-label="Search stocks"]');
  const hgt = () => dlg.evaluate((d) => Math.round(d.getBoundingClientRect().height));
  log("search empty height", await hgt());
  await shot(page, "search-empty", false);
  await page.keyboard.type("infosys");
  const seq = [];
  for (let i = 0; i < 8; i++) { seq.push(await hgt()); await page.waitForTimeout(50); }
  log("search typing heights", seq.join(","));
  await page.waitForTimeout(500);
  await shot(page, "search-typed", false);
  await page.keyboard.press("Control+a");
  await page.keyboard.type("zzzzqq");
  const seq2 = [];
  for (let i = 0; i < 8; i++) { seq2.push(await hgt()); await page.waitForTimeout(50); }
  log("search no-match heights", seq2.join(","));
  await page.waitForTimeout(500);
  await shot(page, "search-none", false);
  await ctx.close();
}
// Phone search still fills the screen.
{
  const ctx = await ctxFor(390, 844, "light");
  const page = await ctx.newPage();
  await go(page, "/dashboard");
  await page.locator('a[href="/search"]:visible').first().tap();
  await page.waitForTimeout(800);
  await page.keyboard.type("infosys");
  await page.waitForTimeout(800);
  log("phone search height", await page.locator('[role="dialog"][aria-label="Search stocks"]').evaluate((d) => Math.round(d.getBoundingClientRect().height)));
  await shot(page, "search-phone", false);
  await ctx.close();
}
// Watchlist row folds away.
{
  const ctx = await ctxFor(1440, 900, "light");
  const page = await ctx.newPage();
  await go(page, "/watchlist");
  const row = page.locator('[aria-label="Remove TCS"]');
  const box = row.locator("xpath=ancestor::div[contains(@class,'grid')][1]");
  await row.click();
  const seq = [];
  for (let i = 0; i < 8; i++) { seq.push(await box.evaluate((d) => Math.round(d.getBoundingClientRect().height)).catch(() => "gone")); await page.waitForTimeout(50); }
  log("watchlist removed row heights", seq.join(","));
  log("watchlist rows after", await page.locator('[aria-label^="Remove "]').count());
  await ctx.close();
}
// Top movers list height slides between company sizes.
{
  const ctx = await ctxFor(1440, 900, "light");
  const page = await ctx.newPage();
  await go(page, "/topmovers");
  await page.getByRole("tab", { name: "Small cap" }).click();
  await page.waitForTimeout(600);
  await shot(page, "topmovers-small");
  await ctx.close();
}
await browser.close();
