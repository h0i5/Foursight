// Temporary: screenshots of the signed-in dashboard and account menu for review. Removed before merge.
import { chromium } from "playwright";
import fs from "node:fs";
const OUT = process.argv[2] || "shots";
fs.mkdirSync(OUT, { recursive: true });
const REAL = "https://foursight-backend.harshiyer.workers.dev/api/v1";
const FAKE = "https://api.invalid/api/v1";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const token = `${b64({ alg: "HS256" })}.${b64({ username: "harsh", exp: 4102444800 })}.x`;
const browser = await chromium.launch();
for (const [w, h] of [[390, 844], [1440, 900], [1920, 1080]]) {
  for (const theme of ["light", "dark"]) {
    {
      const c2 = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 768 ? 2 : 1, isMobile: w < 768, hasTouch: w < 1024 });
      await c2.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await c2.route(FAKE + "/**", async (route) => {
        try {
          const res = await route.fetch({ url: route.request().url().replace(FAKE, REAL) });
          await route.fulfill({ response: res, headers: { ...res.headers(), "access-control-allow-origin": "http://localhost:3000" } });
        } catch { await route.abort(); }
      });
      const lp = await c2.newPage();
      await lp.goto("http://localhost:3000/", { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
      await lp.waitForTimeout(4000);
      await lp.evaluate(() => scrollTo(0, Math.max(0, (document.querySelector("[aria-label=\"Today's movers\"]")?.getBoundingClientRect().top ?? 0) + scrollY - innerHeight / 2)));
      await lp.waitForTimeout(500);
      await lp.screenshot({ path: `${OUT}/landing-${w}-${theme}.jpg`, type: "jpeg", quality: 70 });
      await c2.close();
    }
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 768 ? 2 : 1, isMobile: w < 768, hasTouch: w < 1024 });
    await ctx.addCookies([{ name: "token", value: token, url: "http://localhost:3000" }, { name: "username", value: "harsh", url: "http://localhost:3000" }]);
    await ctx.addInitScript((t) => localStorage.setItem("theme", t), theme);
    await ctx.route(FAKE + "/**", async (route) => {
      try {
        const res = await route.fetch({ url: route.request().url().replace(FAKE, REAL) });
        await route.fulfill({ response: res, headers: { ...res.headers(), "access-control-allow-origin": "http://localhost:3000", "access-control-allow-credentials": "true" } });
      } catch { await route.abort(); }
    });
    const page = await ctx.newPage();
    await page.goto("http://localhost:3000/dashboard", { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(4000);
    const tag = `${w}-${theme}`;
    const movers = page.getByRole("heading", { name: "Top movers" });
    if (await movers.count()) await movers.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${OUT}/movers-${tag}.jpg`, type: "jpeg", quality: 70 });
    await page.getByRole("tab", { name: "Mid cap" }).click().catch(() => {});
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/movers-mid-${tag}.jpg`, type: "jpeg", quality: 70 });
    await page.evaluate(() => scrollTo(0, 0));
    await page.getByRole("button", { name: "Account" }).click().catch(() => {});
    await page.waitForTimeout(400);
    await page.getByRole("menuitem", { name: /Top movers/ }).hover().catch(() => {});
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/menu-${tag}.jpg`, type: "jpeg", quality: 70 });
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    console.log(tag, "overflowX", ov, "url", page.url());
    await ctx.close();
  }
}
for (const f of fs.readdirSync(OUT)) console.log("SHOT", f, fs.readFileSync(`${OUT}/${f}`).toString("base64"));
await browser.close();
