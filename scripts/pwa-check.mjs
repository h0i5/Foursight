// Checks that Foursight installs as an app. Usage: node pwa-check.mjs [baseUrl]
// Run against a production build (`npm run build && npm run start`): the service worker
// only registers there. Exits 1 when a check fails.
//
//  1. Chrome reports no installability errors and reads the manifest without errors.
//  2. The manifest has the fields and icons installing needs, and every icon loads.
//  3. The service worker registers and takes control of the page.
//  4. With the network off, a page shows the offline screen.
//  5. The worker stored nothing but shared static files: no pages, no API answers.
import { chromium } from "playwright";

const BASE = (process.argv[2] || "http://localhost:3000").replace(/\/+$/, "");
const fails = [];
const ok = (cond, what) => {
  console.log(`${cond ? "ok  " : "FAIL"} ${what}`);
  if (!cond) fails.push(what);
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);

await page.goto(`${BASE}/`, { waitUntil: "load" });

// 1. Installability, as Chrome sees it.
const { errors: manifestErrors } = await cdp.send("Page.getAppManifest");
ok(manifestErrors.length === 0, `manifest parses (${manifestErrors.map((e) => e.message).join("; ") || "no errors"})`);

// 2. Manifest contents.
const href = await page.getAttribute('link[rel="manifest"]', "href");
ok(!!href, "page links a manifest");
const manifest = href ? await (await page.request.get(new URL(href, BASE).toString())).json() : {};
for (const key of ["id", "name", "short_name", "start_url", "scope", "display", "background_color", "theme_color"]) {
  ok(manifest[key] !== undefined && manifest[key] !== "", `manifest has ${key}`);
}
ok(manifest.display === "standalone", "manifest display is standalone");
const icons = manifest.icons ?? [];
const has = (size, purpose) => icons.some((i) => i.sizes === size && (i.purpose ?? "any").split(" ").includes(purpose));
ok(has("192x192", "any") && has("512x512", "any"), "192 and 512 icons");
ok(has("512x512", "maskable"), "512 maskable icon");
for (const icon of [...icons, ...(manifest.shortcuts ?? []).flatMap((s) => s.icons ?? [])]) {
  const res = await page.request.get(new URL(icon.src, BASE).toString());
  ok(res.ok(), `icon loads: ${icon.src}`);
}
const appleIcon = await page.getAttribute('link[rel="apple-touch-icon"]', "href");
ok(!!appleIcon, "apple-touch-icon link");
const startup = await page.$$eval('link[rel="apple-touch-startup-image"]', (els) => els.map((e) => e.getAttribute("href")));
ok(startup.length > 0, `iPhone launch screens linked (${startup.length})`);
for (const src of startup) ok((await page.request.get(new URL(src, BASE).toString())).ok(), `launch screen loads: ${src}`);

// 3. Service worker.
const registered = await page.evaluate(async () => {
  if (!("serviceWorker" in navigator)) return "unsupported";
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 15000))]);
  return reg ? reg.active?.scriptURL ?? "no active worker" : "timed out";
});
ok(String(registered).endsWith("/sw.js"), `service worker active (${registered})`);
await page.reload({ waitUntil: "load" });
ok(await page.evaluate(() => !!navigator.serviceWorker.controller), "service worker controls the page");

const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
ok(installabilityErrors.length === 0, `installable (${installabilityErrors.map((e) => e.errorId).join(", ") || "no errors"})`);

// Visit a few more pages so the worker has a chance to store things, then look at what it kept.
for (const path of ["/stocks", "/login", "/stocks/RELIANCE"]) {
  await page.goto(BASE + path, { waitUntil: "load" }).catch(() => {});
  await page.waitForTimeout(1000);
}

// 4. Offline.
await ctx.setOffline(true);
await page.goto(`${BASE}/portfolio`, { waitUntil: "load" }).catch(() => {});
ok((await page.textContent("body").catch(() => ""))?.includes("You're offline"), "offline screen shows with no network");
await ctx.setOffline(false);

// 5. What the worker stored.
const stored = await page.evaluate(async () => {
  const out = [];
  for (const name of await caches.keys()) {
    for (const req of await (await caches.open(name)).keys()) out.push(new URL(req.url));
  }
  return out.map((u) => ({ origin: u.origin, path: u.pathname }));
});
const allowed = (p) => /^\/(_next\/static\/|icons\/|splash\/)/.test(p) || ["/offline.html", "/icon.svg", "/favicon.ico", "/apple-icon.png"].includes(p);
const bad = stored.filter((s) => s.origin !== new URL(BASE).origin || !allowed(s.path));
ok(bad.length === 0, `worker stores only static files (${stored.length} stored${bad.length ? `; unexpected: ${bad.map((b) => b.origin + b.path).join(", ")}` : ""})`);

await browser.close();
console.log(fails.length ? `\n${fails.length} check(s) failed` : "\nAll checks passed");
process.exit(fails.length ? 1 : 0);
