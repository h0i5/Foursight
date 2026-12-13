// Why phone screenshots show wide letter spacing: the same phone screen taken several ways.
// Usage: node font-probe.mjs <siteUrl> <outDir>
import fs from "node:fs";
const { chromium } = await import("playwright");
const BASE = process.argv[2] || "http://localhost:3000";
const OUT = process.argv[3] || "font-probe";
fs.mkdirSync(OUT, { recursive: true });

const b64url = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const TOKEN = `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({ username: "demo", clientID: "c-demo", email: "demo@example.com", exp: 4102444800 })}.sig`;
const host = new URL(BASE).hostname;
const SESSION = ["token", "clientID", "username", "email"].map((name, i) => ({ name, value: [TOKEN, "c-demo", "demo", "demo@example.com"][i], domain: host, path: "/", sameSite: "Lax" }));

const VARIANTS = [
  ["a-now", [], { isMobile: true, hasTouch: true }],
  ["b-hinting-none", ["--font-render-hinting=none"], { isMobile: true, hasTouch: true }],
  ["c-not-mobile", [], { isMobile: false, hasTouch: true }],
  ["d-both", ["--font-render-hinting=none"], { isMobile: false, hasTouch: true }],
  ["e-hinting-none-no-autosize", ["--font-render-hinting=none", "--blink-settings=textAutosizingEnabled=false"], { isMobile: true, hasTouch: true }],
];
const report = {};
for (const [name, args, dev] of VARIANTS) {
  const browser = await chromium.launch({ args });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, ...dev, colorScheme: "light", timezoneId: "Asia/Kolkata", locale: "en-IN" });
  await ctx.addCookies(SESSION);
  await ctx.addInitScript(() => { try { localStorage.setItem("theme", "light"); } catch {} });
  const page = await ctx.newPage();
  await page.route(/\/_vercel\/|accounts\.google\.com|challenges\.cloudflare\.com|umami/, (r) => r.abort());
  try { await page.goto(BASE + "/dashboard", { waitUntil: "networkidle", timeout: 45000 }); } catch {}
  await page.waitForTimeout(3500);
  await page.getByText("Top movers").first().evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 20)).catch(() => {});
  await page.waitForTimeout(800);
  report[name] = await page.evaluate(() => {
    const pick = (re) => [...document.querySelectorAll("body *")].find((e) => e.children.length === 0 && re.test(e.textContent || ""));
    const out = {};
    for (const [k, re] of [["heading", /^Top movers$/], ["tab", /^Large cap$/], ["label", /^Gainers$/]]) {
      const e = pick(re);
      if (!e) continue;
      const s = getComputedStyle(e);
      out[k] = { width: e.getBoundingClientRect().width, font: s.fontFamily.slice(0, 40), size: s.fontSize, weight: s.fontWeight, spacing: s.letterSpacing };
    }
    out.dpr = devicePixelRatio;
    out.fonts = [...document.fonts].filter((f) => f.status === "loaded").map((f) => `${f.family} ${f.weight}`).slice(0, 12);
    return out;
  });
  await page.screenshot({ path: `${OUT}/${name}.png`, clip: { x: 0, y: 0, width: 390, height: 260 } });
  await browser.close();
}
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
