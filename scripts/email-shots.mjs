// Screenshots for the comeback email. Same set-up as readme-shots.mjs: the built site talks to
// that script's sample backend (made-up account, live market data), so no real account shows.
//
// Usage: node email-shots.mjs <siteUrl> <outDir>
// Writes <name>-<light|dark>.webp at full device resolution (cropping happens later).
import fs from "node:fs";

const { chromium } = await import("playwright");
const sharp = (await import("sharp")).default;
const BASE = process.argv[2] || "http://localhost:3000";
const OUT = process.argv[3] || "email-shots";
fs.mkdirSync(OUT, { recursive: true });

const DEVICES = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
};

// [name, path, signed in, device, full page, action]
const SHOTS = [
  ["stock-desktop", "/stocks/RELIANCE", true, "desktop", false],
  ["filings-desktop", "/stocks/RELIANCE", true, "desktop", false, "tab:Filings"],
  ["shareholding-desktop", "/stocks/RELIANCE", true, "desktop", false, "tab:Shareholding"],
  ["stock-phone", "/stocks/RELIANCE", true, "phone", true],
  ["ticket-phone", "/stocks/INFY", true, "phone", false, "buy"],
  ["receipt-phone", "/stocks/INFY", true, "phone", false, "receipt"],
  ["portfolio-desktop", "/portfolio", true, "desktop", true],
  ["dashboard-desktop", "/dashboard", true, "desktop", true],
  ["dashboard-phone", "/dashboard", true, "phone", true],
];
const THEMES = (process.env.THEMES ?? "light").split(",");

const b64url = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const TOKEN = `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({ username: "harsh", clientID: "c-demo", email: "harsh@example.com", exp: 4102444800 })}.sig`;
const host = new URL(BASE).hostname;
const SESSION = ["token", "clientID", "username", "email"].map((name, i) => ({
  name,
  value: [TOKEN, "c-demo", "harsh", "harsh@example.com"][i],
  domain: host,
  path: "/",
  sameSite: "Lax",
}));

// Linux Chromium hints fonts by default, which rounds each letter's width up and spreads
// small text apart. Real phones and Macs don't, so turn it off to match them.
const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });
for (const [name, path, signedIn, device, full, action] of SHOTS) {
  const d = DEVICES[device];
  for (const theme of THEMES) {
    const ctx = await browser.newContext({
      viewport: d.viewport,
      deviceScaleFactor: d.deviceScaleFactor,
      isMobile: d.isMobile ?? false,
      hasTouch: d.hasTouch ?? false,
      colorScheme: theme,
      timezoneId: "Asia/Kolkata",
      locale: "en-IN",
    });
    if (signedIn) await ctx.addCookies(SESSION);
    await ctx.addInitScript((t) => {
      try {
        localStorage.setItem("theme", t);
      } catch {}
    }, theme);
    const page = await ctx.newPage();
    await page.route(/\/_vercel\/|accounts\.google\.com|challenges\.cloudflare\.com|umami/, (r) => r.abort());
    try {
      await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 45000 });
    } catch {}
    await page.waitForTimeout(3500);
    try {
      if (action?.startsWith("tab:")) {
        await page.getByRole("tab", { name: action.slice(4) }).first().click({ timeout: 8000 });
        await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
        await page.waitForTimeout(3000);
        // Scroll the tabs to the top so the content starts the shot.
        await page.getByRole("tablist").first().evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 70));
        await page.waitForTimeout(800);
      } else if (action === "buy" || action === "receipt") {
        await page.getByRole("button", { name: "Buy", exact: true }).last().click({ timeout: 8000 });
        await page.waitForTimeout(1500);
        await page.locator("#qty").fill("10", { timeout: 8000 }).catch(() => {});
        await page.locator("#qty").evaluate((el) => el.blur()).catch(() => {});
        await page.waitForTimeout(800);
        if (action === "receipt") {
          await page.locator("form button[type=submit]").last().click({ timeout: 8000 });
          await page.waitForTimeout(3000);
        }
      }
    } catch (e) {
      console.log(`${name}: action failed: ${e.message}`);
    }
    const png = await page.screenshot({ fullPage: full && !action?.startsWith("tab:") });
    const file = `${OUT}/${name}-${theme}.webp`;
    await sharp(png).webp({ quality: 92, effort: 5 }).toFile(file);
    console.log(`${file}  ${Math.round(fs.statSync(file).size / 1024)} KB`);
    await ctx.close();
  }
}
await browser.close();
