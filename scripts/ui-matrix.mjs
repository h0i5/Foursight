// Foursight screen-size check. Usage: node ui-matrix.mjs [baseUrl] [outDir]
// Elements with the "hit" class get a 44px tap area from a pseudo-element, so they count as big enough.
import { chromium } from "playwright";
import fs from "node:fs";
const BASE = process.argv[2] || "https://foursight.harshiyer.in";
const OUT = process.argv[3] || "shots";
fs.mkdirSync(OUT, { recursive: true });
const SIZES = [[320,640],[360,780],[375,812],[390,844],[414,896],[430,932],[768,1024],[1024,768],[1024,1366],[1366,1024],[1280,800],[1440,900],[1920,1080]];
const PAGES = process.env.PAGES ? JSON.parse(process.env.PAGES) : [["landing","/"],["explore","/stocks"],["topmovers","/topmovers"],["stock","/stocks/RELIANCE"],["index","/indices/nifty-50"],["login","/login"],["signup","/signup"]];
const report = [];
const check = () => {
  const out = { pageOverflowX: document.documentElement.scrollWidth - innerWidth, overflow: [], clipped: [], small: [], tiles: [] };
  const name = (el) => (el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + "." + String(el.className).split(" ").slice(0, 4).join(".")).slice(0, 140) + " «" + (el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 40) + "»";
  // Inside a sideways scroller (like the phone index cards) running past the edge is the point.
  const inScroller = (el) => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX;
      if (o === "auto" || o === "scroll") return true;
    }
    return false;
  };
  for (const el of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    if (!r.width || cs.visibility === "hidden" || cs.display === "none") continue;
    if (r.right > innerWidth + 1 && cs.position !== "fixed" && !el.closest("[aria-hidden=true],.ticker,svg") && !inScroller(el)) out.overflow.push(name(el) + ` right=${Math.round(r.right)}`);
    if ((cs.overflowX === "hidden" || cs.textOverflow === "ellipsis") && el.scrollWidth > el.clientWidth + 1 && el.children.length === 0 && cs.textOverflow !== "ellipsis" && r.width > 1) out.clipped.push(name(el));
    if (el.matches("a,button,[role=button],input,select,[role=tab]") && !el.classList.contains("hit") && (r.height < 44 || r.width < 44) && !el.closest("footer")) out.small.push(name(el) + ` ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  // Stock logo tiles (app/components/ds/Avatar.tsx): square, rounded like an app icon (between
  // 20% and 45% of the width, never a circle or a near-square), and settled: a logo or initials,
  // not still loading. A logo must sit inside its tile.
  for (const el of document.querySelectorAll("[data-logo-tile]")) {
    const r = el.getBoundingClientRect();
    if (!r.width) continue;
    const label = "tile " + (el.closest("a")?.getAttribute("href") || el.parentElement?.innerText?.trim().slice(0, 30) || "?");
    const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) / r.width;
    if (Math.abs(r.width - r.height) > 0.5) out.tiles.push(`${label}: not square (${Math.round(r.width)}x${Math.round(r.height)})`);
    if (!(radius >= 0.2 && radius <= 0.45)) out.tiles.push(`${label}: corner radius ${Math.round(radius * 100)}% of its width`);
    // Logos load lazily, so only tiles on the first screen have to have settled.
    if (el.dataset.logoTile === "loading" && r.top < innerHeight) out.tiles.push(`${label}: still loading`);
    const img = el.querySelector("img");
    if (img && el.dataset.logoTile !== "none") {
      const i = img.getBoundingClientRect();
      if (i.left < r.left - 0.5 || i.right > r.right + 0.5 || i.top < r.top - 0.5 || i.bottom > r.bottom + 0.5) out.tiles.push(`${label}: logo spills out of the tile`);
    }
  }
  out.tiles = out.tiles.slice(0, 15);
  out.overflow = out.overflow.slice(0, 15); out.clipped = out.clipped.slice(0, 15); out.small = out.small.slice(0, 25);
  return out;
};
const browser = await chromium.launch();
for (const zoom of [1, 2]) {
  for (const [w, h] of zoom === 1 ? SIZES : [[390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: w < 768, hasTouch: w < 1024 });
    const page = await ctx.newPage();
    for (const [key, path] of PAGES) {
      try {
        await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 45000 });
      } catch { await page.waitForTimeout(3000); }
      if (zoom === 2) await page.addStyleTag({ content: "html{font-size:200% !important}" });
      await page.waitForTimeout(1500);
      const views = key === "stock" ? ["Side by side", "Ladder", "Depth"] : [null];
      for (const v of views) {
        if (v) { const b = page.getByRole("radio", { name: v }).or(page.getByRole("tab", { name: v })).or(page.getByRole("button", { name: v, exact: true })).first(); if (await b.count()) { await b.click().catch(() => {}); await page.waitForTimeout(600); } }
        const tag = `${key}${v ? "-" + v.split(" ")[0].toLowerCase() : ""}-${w}x${h}${zoom === 2 ? "-text200" : ""}`;
        await page.screenshot({ path: `${OUT}/${tag}.png`, fullPage: true });
        report.push({ tag, ...(await page.evaluate(check)) });
      }
    }
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
const bad = report.filter((r) => r.pageOverflowX > 0 || r.overflow.length || r.clipped.length || r.tiles.length);
console.log(`${report.length} screens, ${bad.length} with overflow, clipping or a misshapen logo tile`);
for (const r of bad) console.log(r.tag, "pageOverflowX=" + r.pageOverflowX, "\n  overflow:", r.overflow.join("\n    "), "\n  clipped:", r.clipped.join("\n    "), "\n  logo tiles:", r.tiles.join("\n    "));
const tileCount = report.reduce((n, r) => n + r.tiles.length, 0);
console.log(`Logo tiles: ${tileCount ? tileCount + " problems (listed above)" : "all square, rounded and settled"}`);
// A page that shows every screenshot side by side, to open in a browser.
fs.writeFileSync(`${OUT}/index.html`, `<!doctype html><meta charset=utf-8><title>Foursight screens</title><style>body{font:13px system-ui;margin:16px;background:#111;color:#ddd}div{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start}figure{margin:0}img{width:240px;display:block;border:1px solid #333}figcaption{margin:4px 0}</style><div>${report.map((r) => `<figure><a href="${r.tag}.png"><img loading=lazy src="${r.tag}.png"></a><figcaption>${r.tag}${r.pageOverflowX > 0 ? " · overflow " + r.pageOverflowX + "px" : ""}</figcaption></figure>`).join("")}</div>`);
// Tap targets under 44px, each listed once with the screens it shows on.
const small = new Map();
for (const r of report) for (const s of r.small) { const k = s.replace(/ \d+x\d+$/, ""); if (!small.has(k)) small.set(k, []); small.get(k).push(r.tag.replace(/^.*?-(\d+x\d+.*)$/, "$1") + " " + s.match(/\d+x\d+$/)[0]); }
console.log(`\n${small.size} tap targets under 44px:`);
for (const [k, v] of small) console.log(" ", k, "\n    on:", [...new Set(v)].slice(0, 6).join(", "));
