// Preview only (branch readme-shots/hero-letter): the hero headlines with and without the
// Spotmarket lettering. Same backend and session setup as readme-shots.mjs; this one sets
// <html data-letter> after load and shoots each variant, plus a close-up of the headline.
import fs from "node:fs";

const { chromium } = await import("playwright");
const sharp = (await import("sharp")).default;
const BASE = process.argv[2] || "http://localhost:3000";
const OUT = process.argv[3] || "screenshots";
fs.mkdirSync(OUT, { recursive: true });

const PAGES = [
  ["landing", "/"],
  ["agents", "/agents"],
];
const DEVICES = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, width: 1600 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, width: 780, isMobile: true, hasTouch: true },
};
// [file name, data-letter, first-line weight, second-line weight]
const VARIANTS = [
  ["a-800-800", "press w", 800, 800],
  ["b-700-700", "press w", 700, 700],
  ["c-600-600", "press w", 600, 600],
  ["d-800-700", "press w", 800, 700],
  ["e-800-600", "press w", 800, 600],
  ["f-800-500", "press w", 800, 500],
  ["g-700-500", "press w", 700, 500],
  ["h-800-400", "press w", 800, 400],
];

const browser = await chromium.launch();
for (const [name, path] of PAGES) {
  for (const [device, d] of Object.entries(DEVICES)) {
    for (const theme of ["light", "dark"]) {
      const ctx = await browser.newContext({
        viewport: d.viewport,
        deviceScaleFactor: d.deviceScaleFactor,
        isMobile: d.isMobile ?? false,
        hasTouch: d.hasTouch ?? false,
        colorScheme: theme,
        timezoneId: "Asia/Kolkata",
        locale: "en-IN",
        reducedMotion: "reduce",
      });
      await ctx.addInitScript((t) => {
        try {
          localStorage.setItem("theme", t);
        } catch {}
      }, theme);
      const page = await ctx.newPage();
      await page.route(/\/_vercel\/|accounts\.google\.com|challenges\.cloudflare\.com/, (r) => r.abort());
      try {
        await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 45000 });
      } catch {}
      await page.waitForTimeout(3000);
      for (const [vname, v, wa, wb] of VARIANTS) {
        await page.evaluate(([v, wa, wb]) => {
          const h = document.documentElement;
          h.setAttribute("data-letter", v);
          h.style.setProperty("--hl-a", String(wa));
          h.style.setProperty("--hl-b", String(wb));
        }, [v, wa, wb]);
        await page.waitForTimeout(600);
        const png = await page.screenshot();
        const file = `${OUT}/${name}-${device}-${theme}-${vname}.webp`;
        await sharp(png).resize({ width: d.width }).webp({ quality: 88, effort: 5 }).toFile(file);
        const box = await page.locator("h1.hero-letter").boundingBox();
        if (box) {
          const pad = 24;
          const clip = {
            x: Math.max(0, box.x - pad),
            y: Math.max(0, box.y - pad),
            width: Math.min(d.viewport.width - Math.max(0, box.x - pad), box.width + pad * 2),
            height: box.height + pad * 2,
          };
          const close = await page.screenshot({ clip });
          await sharp(close).png().toFile(`${OUT}/close-${name}-${device}-${theme}-${vname}.png`);
        }
        console.log(file);
      }
      await ctx.close();
    }
  }
}
await browser.close();
