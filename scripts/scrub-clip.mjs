// Records a short video of a finger-speed scrub across the Sensex chart, at phone width,
// and a strip of frames of the price while it moves. Temporary: for reviewing the scrub
// animation before merging.
// Usage: node scrub-clip.mjs <baseUrl> <outDir> <name>
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const [BASE, OUT, NAME] = process.argv.slice(2);
mkdirSync(`${OUT}/${NAME}`, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 430, height: 700 },
  deviceScaleFactor: 2,
  colorScheme: "dark",
  recordVideo: { dir: `${OUT}/${NAME}`, size: { width: 430, height: 700 } },
});
const page = await ctx.newPage();
await page.goto(BASE + "/indices/sensex", { waitUntil: "networkidle" }).catch(() => {});
const chart = page.locator(".cursor-crosshair").first();
await chart.waitFor({ timeout: 30000 });
await chart.scrollIntoViewIfNeeded();
await page.waitForTimeout(1500);
const box = await chart.boundingBox();
const price = page.locator(".big-num").first();
const y = box.y + box.height / 2;
// Glide right at a steady speed, pause, glide back faster, then let go.
let f = 0;
async function glide(from, to, steps, wait, shoot) {
  for (let i = 0; i <= steps; i++) {
    await page.mouse.move(box.x + 4 + (box.width - 8) * (from + ((to - from) * i) / steps), y);
    await page.waitForTimeout(wait);
    if (shoot && i % 2 === 0) await price.screenshot({ path: `${OUT}/${NAME}/f${String(f++).padStart(3, "0")}.png` });
  }
}
await page.mouse.move(box.x + 4, y);
await page.waitForTimeout(300);
await glide(0, 1, 60, 16, false);
await page.waitForTimeout(400);
await glide(1, 0.1, 30, 16, false);
await page.waitForTimeout(300);
await page.mouse.move(box.x + box.width / 2, box.y - 120);
await page.waitForTimeout(800);
// Frames: a slower glide, shooting the price between moves.
await glide(0.2, 0.8, 24, 16, true);
await page.mouse.move(box.x + box.width / 2, box.y - 120);
for (let i = 0; i < 4; i++) {
  await page.waitForTimeout(60);
  await price.screenshot({ path: `${OUT}/${NAME}/f${String(f++).padStart(3, "0")}.png` });
}
await ctx.close();
await browser.close();
