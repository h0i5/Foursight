// Temporary: screenshots of the avatar style mock-ups. Not part of the site.
import { chromium } from "playwright";
import { readdirSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
const dir = resolve(process.argv[2]);
const out = resolve(process.argv[3]);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1.5 });
for (const f of readdirSync(dir).filter((f) => f.endsWith(".html"))) {
  await page.goto("file://" + dir + "/" + f, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${out}/${f.replace(".html", ".png")}`, fullPage: true });
}
await browser.close();
