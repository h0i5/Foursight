// Temporary: pictures of row highlights for review (hover-shots/* branches only, never merged).
// Usage: node hover-shots.mjs <siteUrl> <outDir>   (site built against `load-check.mjs serve`)
import fs from "node:fs";
import { chromium } from "playwright";

const [BASE, OUT] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const b64url = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const TOKEN = `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({ username: "tester", clientID: "c-test", email: "tester@example.com", exp: 4102444800 })}.sig`;
const host = new URL(BASE).hostname;
const SESSION = ["token", "clientID", "username", "email"].map((name, i) => ({ name, value: [TOKEN, "c-test", "tester", "tester@example.com"][i], domain: host, path: "/", sameSite: "Lax" }));

// [file, path, width, how to find the thing to hover]
const CASES = [
  ["watchlist", "/watchlist", 1440, (p) => p.locator("main a[href^='/stocks/']").nth(1)],
  ["watchlist-phone", "/watchlist", 390, (p) => p.locator("main a[href^='/stocks/']").nth(1)],
  ["index-other-indices", "/indices/nifty-50", 1440, (p) => p.locator("section:has(h2:text-is('Other indices')) a").nth(1)],
  ["index-moving-today", "/indices/nifty-50", 1440, (p) => p.locator("section:has(h2:text-is('Moving today')) a[href^='/stocks/']").nth(1)],
  ["dashboard-moving-today", "/dashboard", 1440, (p) => p.locator("section:has(h2:text-is('Moving today')) a[href^='/stocks/']").nth(1)],
  ["topmovers", "/topmovers", 1440, (p) => p.locator("main a[href^='/stocks/']").nth(1)],
  ["portfolio-orders", "/portfolio/orders", 1440, (p) => p.locator("main a[href^='/stocks/']").nth(1)],
  ["menu", "/dashboard", 1440, async (p) => {
    await p.locator("header [aria-label='Account']").click();
    await p.waitForTimeout(500);
    return p.locator("[role=menu] a[href='/topmovers']");
  }],
];

const browser = await chromium.launch();
for (const theme of ["light", "dark"]) {
  for (const [file, path, w, find] of CASES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 2, colorScheme: theme });
    await ctx.addCookies(SESSION);
    await ctx.addInitScript((t) => { try { localStorage.setItem("theme", t); } catch {} }, theme);
    const page = await ctx.newPage();
    try {
      await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 45000 });
      await page.waitForTimeout(1500);
      const el = await find(page);
      await el.scrollIntoViewIfNeeded();
      await el.hover();
      await page.waitForTimeout(400);
      const b = await el.boundingBox();
      const pad = 48;
      const clip = { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad * 2.5), width: Math.min(w - Math.max(0, b.x - pad), b.width + pad * 2), height: b.height + pad * 5 };
      await page.screenshot({ path: `${OUT}/${file}-${theme}.jpg`, type: "jpeg", quality: 88, clip });
      console.log(`ok   ${file}-${theme}`);
    } catch (e) {
      console.log(`FAIL ${file}-${theme}: ${e.message.split("\n")[0]}`);
      await page.screenshot({ path: `${OUT}/${file}-${theme}-page.jpg`, type: "jpeg", quality: 70 }).catch(() => {});
    }
    await ctx.close();
  }
}
await browser.close();
