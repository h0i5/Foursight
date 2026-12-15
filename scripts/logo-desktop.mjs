// Probe (never merge): why the Foursight tile on /agents still shakes on desktop.
// A: real-time load. Every animation frame, records where the tile's row sits in the layout,
//    the page width (scrollbar), the tile's live transform, and Chrome's layout-shift entries.
// B: slow motion (0.1x) device-resolution screenshots at desktop scales 1, 1.25, 1.5, with and
//    without GPU rasterization, measuring how far the tile's centre strays off its scaling path.
import { chromium } from "playwright";
import { PNG } from "pngjs";

const BASE = process.argv[2] || "http://localhost:3000";
const PART = process.env.PART || "AB";
const SEL = ".pop-in .foursight-tile";

const REC = () => {
  const log = (window.__log = []);
  const shifts = (window.__shifts = []);
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries())
        shifts.push({ t: Math.round(e.startTime), v: +e.value.toFixed(4), src: (e.sources || []).map((s) => {
          const n = s.node; const d = n && n.nodeType === 1 ? n.tagName.toLowerCase() + "." + String(n.className).slice(0, 60) : String(n && n.nodeName);
          return `${d} ${JSON.stringify(s.previousRect)}->${JSON.stringify(s.currentRect)}`;
        }) });
    }).observe({ type: "layout-shift", buffered: true });
  } catch {}
  const t0 = performance.now();
  const f = () => {
    const tile = document.querySelector(".pop-in .foursight-tile");
    const pop = tile && tile.closest(".pop-in");
    const wrap = pop && pop.parentElement;
    if (wrap) {
      const r = wrap.getBoundingClientRect();
      log.push({ t: +(performance.now() - t0).toFixed(1), x: +r.x.toFixed(3), y: +r.y.toFixed(3), cw: document.documentElement.clientWidth, sy: scrollY, tf: getComputedStyle(pop).transform, fonts: document.fonts.status });
    }
    if (performance.now() - t0 < 3000) requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
};

async function partA(browser) {
  const SIZES = [
    { name: "desk-1440-dpr1", w: 1440, h: 900, dpr: 1 },
    { name: "desk-1536-dpr1.25", w: 1536, h: 730, dpr: 1.25 },
    { name: "desk-1280-dpr1.5", w: 1280, h: 650, dpr: 1.5 },
    { name: "phone-390-dpr3", w: 390, h: 844, dpr: 3, mobile: true },
  ];
  for (const s of SIZES) for (const theme of ["dark", "light"]) {
    const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dpr, isMobile: !!s.mobile, hasTouch: !!s.mobile });
    await ctx.addInitScript((t) => { try { localStorage.setItem("theme", t); } catch {} }, theme);
    await ctx.addInitScript(REC);
    await ctx.route(/\/_vercel\/|umami|google\.com|gstatic\.com/, (r) => r.abort());
    const page = await ctx.newPage();
    await page.goto(BASE + "/agents", { waitUntil: "commit" });
    await page.waitForTimeout(3500);
    const { log, shifts } = await page.evaluate(() => ({ log: window.__log, shifts: window.__shifts }));
    const xs = new Set(log.map((l) => l.x)), ys = new Set(log.map((l) => l.y)), cws = new Set(log.map((l) => l.cw));
    const gaps = log.slice(1).map((l, i) => l.t - log[i].t);
    const big = gaps.filter((g) => g > 25).length;
    console.log(`A ${s.name} ${theme}: frames ${log.length}, first at ${log[0]?.t}ms, row x values ${[...xs].join("|")}, y values ${[...ys].join("|")}, page widths ${[...cws].join("|")}, rAF gaps>25ms ${big} (max ${Math.max(...gaps).toFixed(0)}ms)`);
    let prev = null;
    for (const l of log) {
      const key = `${l.x},${l.y},${l.cw},${l.fonts}`;
      if (key !== prev) console.log(`   t=${l.t} x=${l.x} y=${l.y} cw=${l.cw} fonts=${l.fonts} tf=${l.tf}`);
      prev = key;
    }
    for (const sh of shifts) console.log(`   shift t=${sh.t} v=${sh.v} ${sh.src.join(" ; ")}`);
    await ctx.close();
  }
}

function analyse(png, dpr, brandDark) {
  let m = 0, sx = 0, sy = 0;
  for (let y = 0; y < png.height; y++)
    for (let x = 0; x < png.width; x++) {
      const i = (y * png.width + x) * 4;
      const r = png.data[i], g = png.data[i + 1], b = png.data[i + 2];
      const w = Math.max(0, Math.min(1, (g - r - 8) / (brandDark ? 130 : 105)));
      if (w <= 0 || b > g + 10) continue;
      m += w; sx += w * (x + 0.5); sy += w * (y + 0.5);
    }
  return m > 30 ? { size: Math.sqrt(m) / dpr, x: sx / m / dpr, y: sy / m / dpr } : null;
}

async function partB(browser, label) {
  const SIZES = [
    { name: "desk-dpr1", w: 1440, h: 900, dpr: 1 },
    { name: "desk-dpr1.25", w: 1536, h: 730, dpr: 1.25 },
    { name: "desk-dpr1.5", w: 1280, h: 650, dpr: 1.5 },
    { name: "phone-dpr3", w: 390, h: 844, dpr: 3, mobile: true },
  ];
  const RATE = 0.1;
  for (const theme of ["dark"]) for (const s of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dpr, isMobile: !!s.mobile, hasTouch: !!s.mobile });
    await ctx.addInitScript((t) => { try { localStorage.setItem("theme", t); } catch {} }, theme);
    await ctx.route(/\/_vercel\/|umami|google\.com|gstatic\.com/, (r) => r.abort());
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Animation.enable");
    await cdp.send("Animation.setPlaybackRate", { playbackRate: RATE });
    await page.goto(BASE + "/agents", { waitUntil: "commit" });
    await page.locator(SEL).first().waitFor({ state: "attached" });
    const pts = []; const t0 = Date.now(); let clip = null;
    while (Date.now() - t0 < 0.8 / RATE * 1000 + 2500) {
      if (!clip) {
        const st = await page.evaluate(() => { const p = document.querySelector(".pop-in .foursight-tile")?.closest(".pop-in")?.parentElement?.getBoundingClientRect(); return p ? { x: p.x, y: p.y, w: p.width, h: p.height } : null; });
        if (st) { const pad = st.w * 0.15; clip = { x: Math.max(0, st.x - pad), y: Math.max(0, st.y - pad), width: st.w + 2 * pad, height: st.h + 2 * pad }; }
      }
      if (!clip) continue;
      const buf = await page.screenshot({ clip, animations: "allow", scale: "device" });
      const png = PNG.sync.read(buf);
      const a = analyse(png, png.width / clip.width, theme === "dark");
      if (a) pts.push({ t: Date.now() - t0, ...a });
    }
    await ctx.close();
    const fin = pts[pts.length - 1];
    const live = pts.filter((p) => Math.abs(p.size - fin.size) > 0.05);
    let maxR = 0, meanR = 0, track = "";
    if (live.length > 4) {
      const fit = (key) => { const n = live.length, mx = live.reduce((a, p) => a + p.size, 0) / n, my = live.reduce((a, p) => a + p[key], 0) / n; let num = 0, den = 0; live.forEach((p) => { num += (p.size - mx) * (p[key] - my); den += (p.size - mx) ** 2; }); const b = den ? num / den : 0, a = my - b * mx; return live.map((p) => p[key] - (a + b * p.size)); };
      const rx = fit("x"), ry = fit("y"); const res = live.map((_, i) => Math.hypot(rx[i], ry[i]));
      maxR = Math.max(...res); meanR = res.reduce((a, x) => a + x, 0) / res.length;
      track = live.map((p, i) => `${p.size.toFixed(1)}:${rx[i].toFixed(2)},${ry[i].toFixed(2)}`).join(" ");
    }
    console.log(`B ${label} ${s.name} ${theme}: moving shots ${live.length}, max ${maxR.toFixed(3)}px, mean ${meanR.toFixed(3)}px`);
    console.log(`   ${track}`);
  }
}

if (PART.includes("A")) { const b = await chromium.launch(); await partA(b); await b.close(); }
if (PART.includes("B")) {
  let b = await chromium.launch(); await partB(b, "software"); await b.close();
  b = await chromium.launch({ args: ["--enable-gpu-rasterization", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  await partB(b, "gpu-raster"); await b.close();
}
