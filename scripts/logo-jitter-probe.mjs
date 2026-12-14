// Probe (never merge): records real compositor frames of /agents loading and measures how the
// Foursight tile moves while it pops in. The tile only scales round its own centre, so its
// centre should stay put; any wobble of the centre from frame to frame is the shake.
// Also prints Chrome's own reasons for any animation it could not run on the compositor.
import fs from "node:fs";
import { chromium } from "playwright";
import { PNG } from "pngjs";

const BASE = process.argv[2] || "http://localhost:3000";
const OUT = process.argv[3] || "out";
fs.mkdirSync(OUT, { recursive: true });

const VARIANTS = (process.env.VARIANTS || "base").split(",");
const CSS = {
  base: "",
  willchange: ".pop-in.pop-in{will-change:transform,opacity}",
  nofilter: ".pop-in .logo-badge.logo-badge{filter:none}",
  novar: "@keyframes pop-in-x{0%{opacity:0;transform:scale(.35)}55%{opacity:1}100%{opacity:1;transform:none}} .pop-in.pop-in{animation-name:pop-in-x}",
  norise: "@keyframes rise-in-x{from{opacity:.01;transform:translateY(16px)}to{opacity:1;transform:none}} .rise-in.rise-in{animation-name:rise-in-x}",
  fix: process.env.FIX_CSS || "",
};
const PROFILES = [
  { name: "phone-4x", viewport: { width: 390, height: 844 }, dpr: 3, mobile: true, cpu: 4 },
  { name: "laptop", viewport: { width: 1440, height: 900 }, dpr: 2, mobile: false, cpu: 1 },
  { name: "laptop-4x", viewport: { width: 1440, height: 900 }, dpr: 2, mobile: false, cpu: 4 },
];
const RUNS = Number(process.env.RUNS || 3);

const browser = await chromium.launch();
const summary = [];

for (const prof of PROFILES) {
  for (const v of VARIANTS) {
    for (let run = 0; run < RUNS; run++) {
      const ctx = await browser.newContext({ viewport: prof.viewport, deviceScaleFactor: prof.dpr, isMobile: prof.mobile, hasTouch: prof.mobile });
      await ctx.addInitScript((css) => {
        try { localStorage.setItem("theme", "dark"); } catch {}
        if (css) {
          const s = document.createElement("style");
          s.textContent = css;
          document.documentElement.appendChild(s);
        }
      }, CSS[v]);
      await ctx.route(/\/_vercel\/|google\.com|gstatic\.com|challenges\.cloudflare\.com|umami/, (r) => r.abort());
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      if (prof.cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: prof.cpu });
      const frames = [];
      cdp.on("Page.screencastFrame", (f) => {
        frames.push({ t: f.metadata.timestamp, data: f.data });
        cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
      });
      await cdp.send("Page.enable");
      if (run === 0) await browser.startTracing(page, { categories: ["devtools.timeline", "blink.animations", "disabled-by-default-devtools.timeline"] });
      await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1, maxWidth: prof.viewport.width * prof.dpr, maxHeight: prof.viewport.height * prof.dpr });
      await page.goto(BASE + "/agents", { waitUntil: "commit" });
      await page.waitForTimeout(3500 * (prof.cpu > 1 ? 1.5 : 1));
      await cdp.send("Page.stopScreencast");
      if (run === 0) {
        const buf = await browser.stopTracing();
        const trace = JSON.parse(buf.toString());
        const events = trace.traceEvents || trace;
        const anim = events.filter((e) => e.name === "Animation" && e.args?.data && ("compositeFailed" in e.args.data || "unsupportedProperties" in e.args.data));
        const seen = new Map();
        for (const e of anim) {
          const d = e.args.data;
          const k = `${e.id2?.local ?? e.id ?? ""}|${d.id ?? ""}|${d.nodeName ?? ""}|${d.name ?? ""}`;
          if (!seen.has(k) || d.compositeFailed) seen.set(k, { key: k, compositeFailed: d.compositeFailed, unsupported: d.unsupportedProperties });
        }
        const failed = [...seen.values()].filter((x) => x.compositeFailed);
        console.log(`[${prof.name} ${v}] animations seen with composite info: ${seen.size}, not composited: ${failed.length}`);
        for (const f of failed) console.log("   ", JSON.stringify(f));
        const names = {};
        for (const e of events.filter((e) => e.name === "Animation")) {
          const n = e.args?.data?.name;
          if (n) names[n] = (names[n] || 0) + 1;
        }
        console.log("    animation names in trace:", JSON.stringify(names));
      }
      // Where the tile ends up.
      const rect = await page.evaluate(() => {
        const svg = document.querySelector(".pop-in .logo-badge");
        const r = svg.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height };
      });
      await ctx.close();
      const d = prof.dpr;
      const pad = rect.w * 0.25;
      const box = { x0: Math.floor((rect.x - pad) * d), y0: Math.floor((rect.y - pad) * d), x1: Math.ceil((rect.x + rect.w + pad) * d), y1: Math.ceil((rect.y + rect.h + pad) * d) };
      const series = [];
      let saved = 0;
      for (const f of frames) {
        const png = PNG.sync.read(Buffer.from(f.data, "base64"));
        let minx = 1e9, miny = 1e9, maxx = -1, maxy = -1, n = 0;
        for (let y = Math.max(0, box.y0); y < Math.min(png.height, box.y1); y++) {
          for (let x = Math.max(0, box.x0); x < Math.min(png.width, box.x1); x++) {
            const i = (y * png.width + x) * 4;
            const r = png.data[i], g = png.data[i + 1], b = png.data[i + 2];
            if (g - r > 60 && g >= b && g > 90) {
              n++;
              if (x < minx) minx = x;
              if (x > maxx) maxx = x;
              if (y < miny) miny = y;
              if (y > maxy) maxy = y;
            }
          }
        }
        if (n < 30) continue;
        series.push({ t: f.t, cx: (minx + maxx) / 2 / d, cy: (miny + maxy) / 2 / d, w: (maxx - minx + 1) / d, h: (maxy - miny + 1) / d });
        if (run === 0 && saved < 60) {
          // Crop of each frame for a contact sheet.
          const cw = box.x1 - box.x0, ch = box.y1 - box.y0;
          const crop = new PNG({ width: cw, height: ch });
          PNG.bitblt(png, crop, Math.max(0, box.x0), Math.max(0, box.y0), Math.min(cw, png.width - box.x0), Math.min(ch, png.height - box.y0), 0, 0);
          fs.writeFileSync(`${OUT}/${prof.name}-${v}-${String(saved).padStart(2, "0")}.png`, PNG.sync.write(crop));
          saved++;
        }
      }
      if (run === 0) {
        const last = frames[frames.length - 1];
        if (last) fs.writeFileSync(`${OUT}/${prof.name}-${v}-last.png`, Buffer.from(last.data, "base64"));
        const png = last && PNG.sync.read(Buffer.from(last.data, "base64"));
        console.log(`[${prof.name} ${v}] frame ${png?.width}x${png?.height}, tile css rect ${JSON.stringify(rect)}, box ${JSON.stringify(box)}`);
      }
      if (!series.length) {
        console.log(`[${prof.name} ${v} run ${run}] no tile frames found (frames: ${frames.length})`);
        continue;
      }
      const fin = series[series.length - 1];
      // Wobble: how far the centre strays from where it ends, while the tile is growing.
      const growing = series.filter((s) => s.w > fin.w * 0.5);
      const off = growing.map((s) => Math.hypot(s.cx - fin.cx, s.cy - fin.cy));
      const steps = [];
      for (let i = 1; i < growing.length; i++) steps.push(Math.hypot(growing[i].cx - growing[i - 1].cx, growing[i].cy - growing[i - 1].cy));
      // Frame gaps while it moves (ms), to see stutter.
      const moving = series.filter((s, i) => i > 0 && Math.abs(s.w - series[i - 1].w) > 0.01);
      const gaps = [];
      for (let i = 1; i < moving.length; i++) gaps.push(Math.round((moving[i].t - moving[i - 1].t) * 1000));
      const res = {
        profile: prof.name, variant: v, run,
        frames: series.length,
        maxCentreOffPx: +Math.max(0, ...off).toFixed(2),
        maxCentreStepPx: +Math.max(0, ...steps).toFixed(2),
        widths: series.map((s) => +s.w.toFixed(1)).join(" "),
        centres: growing.map((s) => `${(s.cx - fin.cx).toFixed(1)},${(s.cy - fin.cy).toFixed(1)}`).join(" "),
        gapsMs: gaps.join(" "),
      };
      summary.push(res);
      console.log(JSON.stringify(res));
    }
  }
}
await browser.close();
console.log("\nSUMMARY (max centre wobble px, max step px, per run)");
for (const r of summary) console.log(`${r.profile.padEnd(10)} ${r.variant.padEnd(11)} run${r.run}  off ${r.maxCentreOffPx}  step ${r.maxCentreStepPx}  frames ${r.frames}`);
fs.writeFileSync(`${OUT}/summary.json`, JSON.stringify(summary, null, 2));
