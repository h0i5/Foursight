// Probe (never merge): plays /agents' load animations at a tenth of their speed and screenshots
// the Foursight tile about every 100 ms of real time, at device resolution. Each screenshot is a
// real composited frame with the animation still running on the compositor. The tile only
// scales round its own centre, so the centroid of its teal area should move on a straight line
// with its size; how far it strays off that line, frame to frame, is the shake.
import fs from "node:fs";
import { chromium } from "playwright";
import { PNG } from "pngjs";

const BASE = process.argv[2] || "http://localhost:3000";
const VARIANTS = (process.env.VARIANTS || "base").split(",");
const CSS = {
  base: "",
  nofilter: ".pop-in .logo-badge.logo-badge{filter:none!important}",
  fix: process.env.FIX_CSS || "",
};
const SIZES = [
  { name: "laptop-dpr1", w: 1440, h: 900, dpr: 1, mobile: false },
  { name: "laptop-dpr2", w: 1440, h: 900, dpr: 2, mobile: false },
  { name: "phone-dpr3", w: 390, h: 844, dpr: 3, mobile: true },
];
const THEMES = (process.env.THEMES || "dark").split(",");
const RATE = 0.1;

function analyse(png, dpr, brandDark) {
  let m = 0, sx = 0, sy = 0;
  for (let y = 0; y < png.height; y++)
    for (let x = 0; x < png.width; x++) {
      const i = (y * png.width + x) * 4;
      const r = png.data[i], g = png.data[i + 1], b = png.data[i + 2];
      // Coverage of brand teal: green over red, scaled by the full teal's green over red.
      const w = Math.max(0, Math.min(1, (g - r - 8) / (brandDark ? 130 : 105)));
      if (w <= 0 || b > g + 10) continue;
      m += w; sx += w * (x + 0.5); sy += w * (y + 0.5);
    }
  return m > 30 ? { size: Math.sqrt(m) / dpr, x: sx / m / dpr, y: sy / m / dpr } : null;
}

const browser = await chromium.launch();
const all = [];
for (const theme of THEMES)
for (const size of SIZES) {
  for (const v of VARIANTS) {
    const ctx = await browser.newContext({ viewport: { width: size.w, height: size.h }, deviceScaleFactor: size.dpr, isMobile: size.mobile, hasTouch: size.mobile });
    await ctx.addInitScript((t) => { try { localStorage.setItem("theme", t); } catch {} }, theme);
    await ctx.route(/\/_vercel\/|umami|google\.com|gstatic\.com/, (r) => r.abort());
    if (CSS[v]) {
      await ctx.route(/\/agents$/, async (route) => {
        const resp = await route.fetch();
        const html = (await resp.text()).replace("</head>", `<style data-probe>${CSS[v]}</style></head>`);
        await route.fulfill({ response: resp, body: html });
      });
    }
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Animation.enable");
    await cdp.send("Animation.setPlaybackRate", { playbackRate: RATE });
    await page.goto(BASE + "/agents", { waitUntil: "commit" });
    const tile = page.locator(".pop-in .logo-badge").first();
    await tile.waitFor({ state: "attached" });
    // The tile's resting box, from layout (transforms don't change it).
    const rest = await page.evaluate(() => {
      const el = document.querySelector(".pop-in .logo-badge");
      let x = 0, y = 0, n = el;
      while (n) { x += n.offsetLeft ?? 0; y += n.offsetTop ?? 0; n = n.offsetParent; }
      const r = el.getBoundingClientRect();
      return { w: el.clientWidth || 60, h: el.clientHeight || 60 };
    });
    const pts = [];
    const t0 = Date.now();
    let clip = null;
    while (Date.now() - t0 < 0.8 / RATE * 1000 + 2500) {
      if (!clip) {
        const st = await page.evaluate(() => {
          const a = document.querySelector(".pop-in .logo-badge")?.closest(".pop-in");
          const p = a?.parentElement?.getBoundingClientRect();
          return p ? { x: p.x, y: p.y, w: p.width, h: p.height } : null;
        });
        if (st) { const pad = st.w * 0.12; clip = { x: Math.max(0, st.x - pad), y: Math.max(0, st.y - pad), width: st.w + 2 * pad, height: st.h + 2 * pad }; }
      }
      if (!clip) continue;
      const buf = await page.screenshot({ clip, animations: "allow", caret: "initial", scale: "device" });
      const png = PNG.sync.read(buf);
      const a = analyse(png, png.width / clip.width, theme === "dark");
      if (a) pts.push({ t: Date.now() - t0, ...a });
    }
    await ctx.close();
    // Frames where it is still changing.
    const fin = pts[pts.length - 1];
    const live = pts.filter((p) => Math.abs(p.size - fin.size) > 0.05);
    let maxR = 0, meanR = 0, track = "";
    if (live.length > 4) {
      const fit = (key) => {
        const n = live.length, mx = live.reduce((s, p) => s + p.size, 0) / n, my = live.reduce((s, p) => s + p[key], 0) / n;
        let num = 0, den = 0;
        live.forEach((p) => { num += (p.size - mx) * (p[key] - my); den += (p.size - mx) ** 2; });
        const b = den ? num / den : 0, a = my - b * mx;
        return live.map((p) => p[key] - (a + b * p.size));
      };
      const rx = fit("x"), ry = fit("y");
      const res = live.map((_, i) => Math.hypot(rx[i], ry[i]));
      maxR = Math.max(...res);
      meanR = res.reduce((s, x) => s + x, 0) / res.length;
      track = live.map((p, i) => `${p.size.toFixed(1)}:${rx[i].toFixed(2)},${ry[i].toFixed(2)}`).join(" ");
    }
    const out = { theme, size: size.name, variant: v, shots: pts.length, moving: live.length, maxShakePx: +maxR.toFixed(3), meanShakePx: +meanR.toFixed(3), finalSize: fin && +fin.size.toFixed(2), track };
    all.push(out);
    console.log(JSON.stringify(out));
  }
}
await browser.close();
console.log("\nSUMMARY: how far the tile's centre strays off its straight scaling path, in CSS px");
for (const r of all) console.log(`${r.theme.padEnd(5)} ${r.size.padEnd(12)} ${r.variant.padEnd(9)} max ${String(r.maxShakePx).padEnd(6)} mean ${String(r.meanShakePx).padEnd(6)} moving shots ${r.moving}`);
