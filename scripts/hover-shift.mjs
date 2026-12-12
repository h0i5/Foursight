// Hover-shift check: does anything on the page move while the pointer slides along a chart?
//
// Usage: node hover-shift.mjs <baseUrl>
//
// Opens pages with a line chart at phone and desktop widths, slides the mouse across the
// first chart from left to right, and lists every element whose box moved or resized,
// plus any layout shifts the browser reports. Ignores what is meant to move or change: the
// scrolling ticker, the chart's own overlays (the scrub label and dots), elements that were
// replaced, and text that only got wider or narrower in place. Uses live data. Exits 1 if
// anything moved.
// It needs playwright installed beside it.
import { chromium } from "playwright";

const [BASE] = process.argv.slice(2);
if (!BASE) {
  console.error("Usage: node hover-shift.mjs <baseUrl>");
  process.exit(2);
}

const CASES = [
  ["landing", "/", [390, 844]],
  ["landing", "/", [1440, 900]],
  ["landing", "/", [1920, 1080]],
  ["stock", "/stocks/RELIANCE", [390, 844]],
  ["stock", "/stocks/RELIANCE", [1280, 800]],
  ["index", "/indices/nifty-50", [390, 844]],
  ["index", "/indices/nifty-50", [1280, 800]],
];

const browser = await chromium.launch();
let moved = 0;
for (const [name, path, [w, h]] of CASES) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto(BASE + path, { waitUntil: "networkidle" }).catch(() => {});
  const chart = page.locator(".cursor-crosshair").first();
  if (!(await chart.count())) {
    console.log(`skip     ${name}-${w}: no chart (no data?)`);
    await page.close();
    continue;
  }
  await chart.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);
  const box = await chart.boundingBox();
  // Watch layout shifts, and every element's box, before and during the slide.
  await page.evaluate(() => {
    window.__shifts = [];
    new PerformanceObserver((l) => {
      for (const e of l.getEntries())
        window.__shifts.push(
          ...e.sources.filter((s) => !window.__ignore(s.node)).map((s) => ({
            node: s.node ? `${s.node.nodeName.toLowerCase()}.${String(s.node.className?.baseVal ?? s.node.className ?? "").slice(0, 60)} «${(s.node.textContent || "").trim().slice(0, 30)}»` : "?",
            from: [s.previousRect.x, s.previousRect.y, s.previousRect.width, s.previousRect.height].map(Math.round),
            to: [s.currentRect.x, s.currentRect.y, s.currentRect.width, s.currentRect.height].map(Math.round),
          })),
        );
    }).observe({ type: "layout-shift" });
    const chartBits = (el) => el.closest(".cursor-crosshair") || (el.closest(".absolute") && el.closest("div.relative")?.querySelector(".cursor-crosshair"));
    const all = [...document.querySelectorAll("main *, section *, h1, h2")].filter((el) => !chartBits(el) && !el.closest(".ticker, svg"));
    window.__ignore = (node) => !node || !node.isConnected || node.closest?.(".ticker") || chartBits(node);
    window.__els = all;
    window.__before = all.map((el) => {
      const r = el.getBoundingClientRect();
      return [r.x, r.y, r.width, r.height].map(Math.round);
    });
    window.__sw = document.documentElement.scrollWidth;
  });
  const report = new Map();
  for (let i = 0; i <= 24; i++) {
    await page.mouse.move(box.x + 2 + ((box.width - 4) * i) / 24, box.y + box.height / 2);
    await page.waitForTimeout(60);
    const diff = await page.evaluate(() =>
      window.__els
        .map((el, k) => {
          if (!el.isConnected) return null;
          const r = el.getBoundingClientRect();
          const now = [r.x, r.y, r.width, r.height].map(Math.round);
          const was = window.__before[k];
          // Gone, or only its own size changed with its start in place: content, not a shift.
          if (!now[2] && !now[3]) return null;
          if (Math.abs(now[0] - was[0]) <= 1 && Math.abs(now[1] - was[1]) <= 1) return null;
          const cls = String(el.className?.baseVal ?? el.className ?? "").slice(0, 60);
          return `${el.nodeName.toLowerCase()}.${cls} «${(el.textContent || "").trim().slice(0, 24)}» ${was.join(",")} -> ${now.join(",")}`;
        })
        .filter(Boolean)
        .concat(document.documentElement.scrollWidth !== window.__sw ? [`page width ${window.__sw} -> ${document.documentElement.scrollWidth}`] : []),
    );
    for (const d of diff) if (!report.has(d.replace(/ -> .*/, ""))) report.set(d.replace(/ -> .*/, ""), `at ${Math.round((i / 24) * 100)}%: ${d}`);
  }
  const shifts = await page.evaluate(() => window.__shifts);
  if (!report.size && !shifts.length) console.log(`still    ${name}-${w}`);
  else {
    moved++;
    console.log(`MOVES    ${name}-${w}`);
    [...report.values()].slice(0, 15).forEach((l) => console.log(`         ${l}`));
    shifts.slice(0, 10).forEach((s) => console.log(`         shift ${s.node} ${s.from} -> ${s.to}`));
  }
  await page.close();
}
await browser.close();
console.log(moved ? `${moved} pages move on hover.` : "Nothing moves on hover.");
process.exit(moved ? 1 : 0);
