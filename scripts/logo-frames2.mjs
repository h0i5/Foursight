// Probe (never merge): real-time frame pacing on /agents' first second, desktop vs phone, and
// how much raster work the page does meanwhile. Variants switch off the blur in rise-in, or the
// desktop-only scattered tiles, to see which one loads the frames while the logo springs in.
import fs from "node:fs";
import { chromium } from "playwright";

const BASE = process.argv[2] || "http://localhost:3000";
const CSS = {
  base: "",
  noblur: "@keyframes rise-nb{from{opacity:.01;transform:translateY(16px)}to{opacity:1;transform:none}}.rise-in.rise-in{animation-name:rise-nb!important}",
  noscatter: "[data-depth]{display:none!important}",
  neither: "@keyframes rise-nb{from{opacity:.01;transform:translateY(16px)}to{opacity:1;transform:none}}.rise-in.rise-in{animation-name:rise-nb!important}[data-depth]{display:none!important}",
};
const SIZES = [
  { name: "desk-1440-dpr1", w: 1440, h: 900, dpr: 1 },
  { name: "desk-1536-dpr1.25", w: 1536, h: 730, dpr: 1.25 },
  { name: "phone-390-dpr3", w: 390, h: 844, dpr: 3, mobile: true },
];
const MODES = { software: [], gpu: ["--enable-gpu-rasterization", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] };

for (const [mode, args] of Object.entries(MODES)) {
  const browser = await chromium.launch({ args });
  for (const s of SIZES) for (const v of Object.keys(CSS)) {
    const res = [];
    for (let run = 0; run < 3; run++) {
      const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dpr, isMobile: !!s.mobile, hasTouch: !!s.mobile });
      await ctx.addInitScript(() => { try { localStorage.setItem("theme", "dark"); } catch {} });
      await ctx.route(/\/_vercel\/|umami|google\.com|gstatic\.com/, (r) => r.abort());
      if (CSS[v]) await ctx.route(/\/agents$/, async (route) => { const resp = await route.fetch(); const html = (await resp.text()).replace("</head>", `<style>${CSS[v]}</style></head>`); await route.fulfill({ response: resp, body: html }); });
      // warm the server and caches once
      const warm = await ctx.newPage(); await warm.goto(BASE + "/agents", { waitUntil: "load" }); await warm.close();
      const page = await ctx.newPage();
      const file = `/tmp/trace-${mode}-${s.name}-${v}-${run}.json`;
      await browser.startTracing(page, { path: file, categories: ["cc", "viz", "gpu", "benchmark", "disabled-by-default-devtools.timeline", "disabled-by-default-devtools.timeline.frame", "blink"] });
      await page.goto(BASE + "/agents", { waitUntil: "commit" });
      await page.waitForTimeout(1800);
      await browser.stopTracing();
      await ctx.close();
      const ev = JSON.parse(fs.readFileSync(file, "utf8")).traceEvents;
      const nav = ev.find((e) => e.name === "navigationStart" || e.name === "TracingStartedInBrowser");
      const fcp = ev.find((e) => e.name === "firstContentfulPaint");
      const t0 = (fcp || nav).ts;
      const win = (e) => e.ts >= t0 && e.ts <= t0 + 1000000;
      const states = {};
      ev.filter((e) => e.name === "PipelineReporter" && e.ph === "b" && win(e)).forEach((e) => {
        const st = e.args?.chrome_frame_reporter?.state ?? e.args?.data?.state ?? JSON.stringify(e.args).match(/STATE_[A-Z_]+/)?.[0] ?? "?";
        states[st] = (states[st] || 0) + 1;
      });
      const sum = (names) => ev.filter((e) => names.includes(e.name) && e.ph === "X" && win(e)).reduce((a, e) => a + (e.dur || 0), 0) / 1000;
      const draws = ev.filter((e) => (e.name === "DrawFrame" || e.name === "Display::DrawAndSwap") && win(e)).map((e) => e.ts).sort((a, b) => a - b);
      const gaps = draws.slice(1).map((t, i) => (t - draws[i]) / 1000);
      res.push({ states, raster: sum(["RasterTask", "GpuRasterization", "RasterizerTaskImpl::RunOnWorkerThread"]).toFixed(0), paint: sum(["Paint", "PaintArtifactCompositor::Update"]).toFixed(0), draws: draws.length, gapsOver20: gaps.filter((g) => g > 20).length, maxGap: gaps.length ? Math.max(...gaps).toFixed(0) : "-" });
      fs.unlinkSync(file);
    }
    console.log(`C ${mode} ${s.name} ${v}: ` + res.map((r) => `[frames ${JSON.stringify(r.states)} draws ${r.draws} gaps>20ms ${r.gapsOver20} max ${r.maxGap}ms raster ${r.raster}ms paint ${r.paint}ms]`).join(" "));
  }
  await browser.close();
}
