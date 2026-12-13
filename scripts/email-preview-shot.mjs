// Screenshots of the rendered email (docs/email-preview/index.html) at desktop and phone widths.
import fs from "node:fs";
import path from "node:path";
const { chromium } = await import("playwright");
const sharp = (await import("sharp")).default;
const file = "file://" + path.resolve(process.argv[2]);
const out = process.argv[3];
fs.mkdirSync(out, { recursive: true });
// Linux Chromium hints fonts by default, which rounds each letter's width up and spreads
// small text apart. Real phones and Macs don't, so turn it off to match them.
const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });
for (const [name, width, scale] of [["email-desktop", 760, 2], ["email-phone", 390, 3]]) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: scale, colorScheme: "light" });
  const page = await ctx.newPage();
  await page.goto(file, { waitUntil: "networkidle" }).catch(() => {});
  await page.waitForTimeout(2500);
  const png = await page.screenshot({ fullPage: true });
  await sharp(png).png().toFile(`${out}/${name}.png`);
  console.log(name);
  await ctx.close();
}
await browser.close();
