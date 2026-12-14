// One-off probe (branch ci/lcp-probe, never merged): which elements shift on sign-in and sign-up.
const { chromium } = await import("playwright");
const BASES = process.argv.slice(2);
const browser = await chromium.launch();
const SETUPS = [
  { name: "phone", viewport: { width: 390, height: 844 }, cpu: 4, mobile: true },
  { name: "laptop", viewport: { width: 1440, height: 900 }, cpu: 1, mobile: false },
];
for (const BASE of BASES) for (const s of SETUPS) for (const path of ["/login", "/signup"]) for (let run = 0; run < 3; run++) {
  const ctx = await browser.newContext({ viewport: s.viewport, isMobile: s.mobile, hasTouch: s.mobile });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    window.__s = [];
    const name = (n) => { if (!n || !n.tagName) return String(n?.nodeName); let p = n, out = []; for (let i = 0; p && p.tagName && i < 3; i++, p = p.parentElement) out.push(p.tagName.toLowerCase() + (p.className && typeof p.className === "string" ? "." + p.className.trim().split(/\s+/).slice(0, 3).join(".") : "")); return out.join(" < "); };
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__s.push({ t: Math.round(e.startTime), v: +e.value.toFixed(4), src: (e.sources || []).map((x) => `${name(x.node)} [${[x.previousRect.y, x.previousRect.height].map(Math.round)}]->[${[x.currentRect.y, x.currentRect.height].map(Math.round)}]`) }); })).observe({ type: "layout-shift", buffered: true });
  });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: s.cpu });
  await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForTimeout(4000);
  const shifts = await page.evaluate(() => window.__s);
  console.log(`${BASE.endsWith("3001") ? "branch" : "main"} ${s.name} ${path} run ${run}: CLS ${shifts.reduce((a, b) => a + b.v, 0).toFixed(4)}`);
  for (const x of shifts) console.log(`   t=${x.t} v=${x.v}\n      ${x.src.join("\n      ")}`);
  await ctx.close();
}
await browser.close();
