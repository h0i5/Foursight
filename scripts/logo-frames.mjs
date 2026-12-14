// Probe (never merge): drives Chrome's compositor one frame at a time (begin-frame control) and
// screenshots every real composited frame of /agents loading, at device resolution. The
// Foursight tile only scales round its centre, so its teal area's centroid should move in a
// straight line with its size. Anything off that line, frame to frame, is the shake.
// Also counts dropped frames during the pop-in in a normal, real-time load.
import fs from "node:fs";
import { spawn, execSync } from "node:child_process";
import { PNG } from "pngjs";

const BASE = process.argv[2] || "http://localhost:3000";
const OUT = process.argv[3] || "out";
fs.mkdirSync(OUT, { recursive: true });
const SHELL = execSync("ls -d $HOME/.cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell | head -1").toString().trim();
const VARIANTS = (process.env.VARIANTS || "base").split(",");
const CSS = {
  base: "",
  nofilter: ".pop-in .logo-badge.logo-badge{filter:none!important}",
  noshadow: ".pop-in > span.shrink-0{box-shadow:none!important}",
  willchange: ".pop-in.pop-in{will-change:transform,opacity}",
  norise: "@keyframes rise-in-x{from{opacity:.01;transform:translateY(16px)}to{opacity:1;transform:none}} .rise-in.rise-in{animation-name:rise-in-x}",
  fix: process.env.FIX_CSS || "",
};
const SIZES = [
  { name: "laptop-dpr2", w: 1440, h: 900, dpr: 2, mobile: false },
  { name: "laptop-dpr1", w: 1440, h: 900, dpr: 1, mobile: false },
  { name: "phone-dpr3", w: 390, h: 844, dpr: 3, mobile: true },
];

function launch(extra) {
  return new Promise((ok, bad) => {
    const p = spawn(SHELL, ["--headless", "--no-sandbox", "--remote-debugging-port=0", "--hide-scrollbars", ...extra, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
    let buf = "";
    p.stderr.on("data", (d) => {
      buf += d;
      const m = buf.match(/DevTools listening on (ws:\S+)/);
      if (m) ok({ proc: p, ws: m[1] });
    });
    setTimeout(() => bad(new Error("no devtools: " + buf.slice(-500))), 15000);
  });
}
function client(url) {
  const ws = new WebSocket(url);
  let id = 0;
  const wait = new Map();
  const listeners = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && wait.has(m.id)) {
      const [ok, bad] = wait.get(m.id);
      wait.delete(m.id);
      m.error ? bad(new Error(JSON.stringify(m.error))) : ok(m.result);
    } else listeners.forEach((f) => f(m));
  };
  const send = (method, params = {}, sessionId) =>
    new Promise((ok, bad) => {
      const i = ++id;
      wait.set(i, [ok, bad]);
      ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  return new Promise((ok) => (ws.onopen = () => ok({ send, on: (f) => listeners.push(f), close: () => ws.close() })));
}

async function page(c, size, css, opts = {}) {
  const { targetId } = await c.send("Target.createTarget", { url: "about:blank", enableBeginFrameControl: !!opts.frames });
  const { sessionId: s } = await c.send("Target.attachToTarget", { targetId, flatten: true });
  const S = (m, p) => c.send(m, p, s);
  await S("Page.enable");
  await S("Runtime.enable");
  await S("Network.enable");
  await S("Network.setCacheDisabled", { cacheDisabled: true });
  await S("Emulation.setDeviceMetricsOverride", { width: size.w, height: size.h, deviceScaleFactor: size.dpr, mobile: size.mobile });
  await S("Page.addScriptToEvaluateOnNewDocument", { source: `try{localStorage.setItem("theme","dark")}catch{}` });
  if (css) {
    await S("Fetch.enable", { patterns: [{ urlPattern: "*/agents", requestStage: "Response" }] });
    c.on(async (m) => {
      if (m.sessionId !== s || m.method !== "Fetch.requestPaused") return;
      const { requestId } = m.params;
      const body = await S("Fetch.getResponseBody", { requestId });
      let html = body.base64Encoded ? Buffer.from(body.body, "base64").toString() : body.body;
      html = html.replace("</head>", `<style data-probe>${css}</style></head>`);
      await S("Fetch.fulfillRequest", { requestId, responseCode: 200, responseHeaders: m.params.responseHeaders, body: Buffer.from(html).toString("base64") });
    });
  }
  if (opts.cpu) await S("Emulation.setCPUThrottlingRate", { rate: opts.cpu });
  return { S, targetId };
}

const tileRect = async (S) =>
  (await S("Runtime.evaluate", { expression: `JSON.stringify((()=>{const r=document.querySelector(".pop-in .logo-badge")?.getBoundingClientRect();return r&&{x:r.x,y:r.y,w:r.width,h:r.height}})())`, returnByValue: true })).result.value;

function analyse(png, rect, dpr) {
  // Teal coverage per pixel: how far green stands above red, against the full brand teal.
  const cx0 = (rect.x + rect.w / 2) * dpr, cy0 = (rect.y + rect.h / 2) * dpr, half = rect.w * 0.62 * dpr;
  let m = 0, sx = 0, sy = 0;
  for (let y = Math.max(0, Math.floor(cy0 - half)); y < Math.min(png.height, Math.ceil(cy0 + half)); y++)
    for (let x = Math.max(0, Math.floor(cx0 - half)); x < Math.min(png.width, Math.ceil(cx0 + half)); x++) {
      const i = (y * png.width + x) * 4;
      const r = png.data[i], g = png.data[i + 1], b = png.data[i + 2];
      if (b > g) continue;
      const w = Math.max(0, Math.min(1, (g - r - 8) / 130));
      if (w <= 0) continue;
      m += w; sx += w * (x + 0.5); sy += w * (y + 0.5);
    }
  return m > 50 ? { size: Math.sqrt(m) / dpr, x: sx / m / dpr, y: sy / m / dpr } : null;
}

const { proc, ws } = await launch(["--enable-begin-frame-control", "--run-all-compositor-stages-before-draw"]);
const c = await client(ws);
const results = [];
for (const size of SIZES) {
  for (const v of VARIANTS) {
    const { S, targetId } = await page(c, size, CSS[v], { frames: true });
    const shots = [];
    // Renderer TimeTicks are CLOCK_MONOTONIC milliseconds, the same clock as process.hrtime.
    let t = Number(process.hrtime.bigint()) / 1e6;
    S("Page.navigate", { url: BASE + "/agents" });
    for (let f = 0; f < 260; f++) {
      t += 1000 / 60;
      const r = await S("HeadlessExperimental.beginFrame", { frameTimeTicks: t, interval: 1000 / 60, screenshot: { format: "png" } }).catch((e) => ({ err: String(e) }));
      if (r.screenshotData) shots.push({ f, data: r.screenshotData, damage: r.hasDamage });
      await new Promise((r) => setTimeout(r, 4));
    }
    const rect = JSON.parse(await tileRect(S) || "null");
    await c.send("Target.closeTarget", { targetId });
    if (!rect) { console.log(`[${size.name} ${v}] no tile`); continue; }
    const pts = [];
    let sheet = [];
    for (const sh of shots) {
      const png = PNG.sync.read(Buffer.from(sh.data, "base64"));
      const dpr = png.width / size.w;
      const a = analyse(png, rect, dpr);
      if (a) pts.push({ f: sh.f, ...a });
    }
    // Only the frames where the tile is still changing size.
    const fin = pts[pts.length - 1];
    const live = pts.filter((p, i) => i === 0 || Math.abs(p.size - pts[i - 1].size) > 0.02 || Math.abs(p.x - pts[i - 1].x) > 0.02 || Math.abs(p.y - pts[i - 1].y) > 0.02);
    // Fit centroid = a + b*size (a uniform scale moves it on a straight line), then residuals.
    const fit = (key) => {
      const n = live.length, mx = live.reduce((s, p) => s + p.size, 0) / n, my = live.reduce((s, p) => s + p[key], 0) / n;
      let num = 0, den = 0;
      live.forEach((p) => { num += (p.size - mx) * (p[key] - my); den += (p.size - mx) ** 2; });
      const b = den ? num / den : 0, a = my - b * mx;
      return live.map((p) => p[key] - (a + b * p.size));
    };
    const rx = live.length > 3 ? fit("x") : [], ry = live.length > 3 ? fit("y") : [];
    const res = live.map((_, i) => Math.hypot(rx[i], ry[i]));
    const out = {
      size: size.name, variant: v, frames: shots.length, liveFrames: live.length,
      maxResidualPx: +Math.max(0, ...res).toFixed(3),
      meanResidualPx: +(res.reduce((s, x) => s + x, 0) / Math.max(1, res.length)).toFixed(3),
      track: live.map((p) => `${p.f}:${p.size.toFixed(1)}@${(p.x - fin.x).toFixed(2)},${(p.y - fin.y).toFixed(2)}`).join(" "),
    };
    results.push(out);
    console.log(JSON.stringify(out));
  }
}
c.close();
proc.kill();

// Real-time loads: dropped frames while the logo pops in.
if (process.env.PACING === "1") {
  const { proc: p2, ws: ws2 } = await launch([]);
  const c2 = await client(ws2);
  for (const size of SIZES.slice(0, 1).concat(SIZES.slice(2))) {
    for (const v of VARIANTS) {
      for (const cpu of [1, 4]) {
        const { S, targetId } = await page(c2, size, CSS[v], { cpu });
        const events = [];
        c2.on((m) => { if (m.method === "Tracing.dataCollected") events.push(...m.params.value); });
        const done = new Promise((ok) => c2.on((m) => m.method === "Tracing.tracingComplete" && ok()));
        await c2.send("Tracing.start", { traceConfig: { includedCategories: ["cc", "benchmark", "viz", "disabled-by-default-devtools.timeline.frame", "devtools.timeline"] }, transferMode: "ReportEvents" });
        await S("Page.navigate", { url: BASE + "/agents" });
        await new Promise((r) => setTimeout(r, 3000));
        await c2.send("Tracing.end");
        await done;
        await c2.send("Target.closeTarget", { targetId });
        const fcp = events.find((e) => e.name === "firstContentfulPaint" || e.name === "firstPaint");
        const t0 = fcp ? fcp.ts : 0;
        const reps = events.filter((e) => e.name === "PipelineReporter" && e.ph === "b" && e.ts >= t0 && e.ts <= t0 + 1000000);
        const states = {};
        reps.forEach((e) => { const st = e.args?.chrome_frame_reporter?.state ?? e.args?.data?.state ?? "?"; states[st] = (states[st] || 0) + 1; });
        console.log(`pacing ${size.name} ${v} cpu${cpu}: first paint found ${!!fcp}, frames in first 1 s: ${JSON.stringify(states)}`);
      }
    }
  }
  c2.close();
  p2.kill();
}
fs.writeFileSync(`${OUT}/frames.json`, JSON.stringify(results, null, 2));
console.log("\nSUMMARY: shake = how far the tile's centre strays off its straight scaling path (px)");
for (const r of results) console.log(`${r.size.padEnd(12)} ${r.variant.padEnd(11)} max ${r.maxResidualPx}  mean ${r.meanResidualPx}  moving frames ${r.liveFrames}`);
process.exit(0);
