// Preview only (readme-shots/phone-map branch): pictures and clips of the phone market map
// layouts, ?map=a|b|c, against the readme-shots backend (live market data).
// Usage: node map-preview.mjs <siteUrl> <outDir>
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const { chromium } = await import("playwright");
const BASE = process.argv[2] || "http://localhost:3000";
const OUT = process.argv[3] || "map-preview";
fs.mkdirSync(OUT, { recursive: true });

const LOOKS = ["now", "a", "b", "c"];
const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });

async function ctxFor(theme, video) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: video ? 2 : 3,
    isMobile: true,
    hasTouch: true,
    colorScheme: theme,
    timezoneId: "Asia/Kolkata",
    locale: "en-IN",
  });
  await ctx.addInitScript((t) => {
    try {
      localStorage.setItem("theme", t);
    } catch {}
  }, theme);
  return ctx;
}

async function open(page, look) {
  await page.route(/\/_vercel\/|accounts\.google\.com|challenges\.cloudflare\.com/, (r) => r.abort());
  try {
    await page.goto(`${BASE}/stocks?map=${look}`, { waitUntil: "networkidle", timeout: 45000 });
  } catch {}
  await page.waitForTimeout(2500);
  const top = await page.evaluate(() => {
    const el = document.querySelector('section[aria-label="Market map"]');
    return el ? el.getBoundingClientRect().top + window.scrollY - 72 : 0;
  });
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), top);
  await page.waitForTimeout(400);
}

// The first thing to tap in each layout, and the way back.
async function into(page, look) {
  if (look === "a") await page.locator("button.map-sector").first().tap();
  if (look === "b") await page.locator("button[aria-pressed]").nth(3).tap();
  if (look === "c") await page.locator('section[aria-label="Market map"] button.row-hover').first().tap();
  if (look === "now") await page.locator('section[aria-label="Market map"] button[aria-expanded]').nth(1).tap();
}
async function back(page, look) {
  if (look === "a") await page.getByRole("button", { name: "All sectors" }).tap();
  if (look === "b") await page.locator("button[aria-pressed]").first().tap();
  if (look === "c") await page.keyboard.press("Escape");
  if (look === "now") await page.locator('section[aria-label="Market map"] button[aria-expanded="true"]').tap();
}

for (const look of LOOKS) {
  for (const theme of ["light", "dark"]) {
    const ctx = await ctxFor(theme, false);
    const page = await ctx.newPage();
    await open(page, look);
    await page.screenshot({ path: `${OUT}/${look}-${theme}.png` });
    await into(page, look);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${OUT}/${look}-open-${theme}.png` });
    console.log(look, theme);
    await ctx.close();
  }
}

// Clips: tap in, look, go back, tap another.
for (const look of LOOKS) {
  for (const theme of ["light", "dark"]) {
    const ctx = await ctxFor(theme, true);
    const page = await ctx.newPage();
    await open(page, look);
    // Full-resolution frames from Chromium's screencast, put together with ffmpeg below.
    const cdp = await ctx.newCDPSession(page);
    const frames = [];
    cdp.on("Page.screencastFrame", async (f) => {
      frames.push({ t: f.metadata.timestamp, data: f.data });
      try {
        await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId });
      } catch {}
    });
    await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: 780, maxHeight: 1688, everyNthFrame: 1 });
    await page.waitForTimeout(800);
    await into(page, look);
    await page.waitForTimeout(1800);
    await back(page, look);
    await page.waitForTimeout(1200);
    if (look === "a") await page.locator("button.map-sector").nth(2).tap();
    if (look === "b") await page.locator("button[aria-pressed]").nth(5).tap();
    if (look === "c") await page.locator('section[aria-label="Market map"] button.row-hover').last().tap();
    await page.waitForTimeout(1800);
    // Switching index plays the map in again.
    if (look === "a") await page.getByRole("button", { name: "All sectors" }).tap().catch(() => {});
    if (look === "c") await page.keyboard.press("Escape");
    await page.waitForTimeout(800);
    await page.getByRole("radio", { name: "Nifty 100" }).or(page.getByRole("tab", { name: "Nifty 100" })).or(page.getByRole("button", { name: "Nifty 100" })).first().tap().catch(() => {});
    await page.waitForTimeout(2500);
    await cdp.send("Page.stopScreencast").catch(() => {});
    await ctx.close();
    const dir = `/tmp/frames-${look}-${theme}`;
    fs.mkdirSync(dir, { recursive: true });
    const list = [];
    frames.forEach((f, i) => {
      fs.writeFileSync(`${dir}/${i}.jpg`, Buffer.from(f.data, "base64"));
      const next = frames[i + 1]?.t ?? f.t + 0.5;
      list.push(`file '${dir}/${i}.jpg'`, `duration ${Math.max(0.001, next - f.t).toFixed(4)}`);
    });
    list.push(`file '${dir}/${frames.length - 1}.jpg'`);
    fs.writeFileSync(`${dir}/list.txt`, list.join("\n"));
    fs.mkdirSync(`${OUT}/clips`, { recursive: true });
    execFileSync("ffmpeg", ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", `${dir}/list.txt`, "-vf", "fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "23", "-movflags", "+faststart", `${OUT}/clips/${look}-${theme}.mp4`]);
    console.log("clip", look, theme);
  }
}
await browser.close();
