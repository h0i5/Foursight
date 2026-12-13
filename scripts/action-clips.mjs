// Temporary: records the new action feedback at phone size for review. Removed before merge.
// Signed-in screens run against a stand-in API: the site is built with
// NEXT_PUBLIC_API_URL=https://api.invalid/api/v1, account calls are answered here, and
// everything else (prices, charts) goes to the real backend.
// Usage: node action-clips.mjs <baseUrl> <outDir>
import { chromium } from "playwright";
import { mkdirSync, writeFileSync, readdirSync, renameSync } from "node:fs";

const [BASE, OUT] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const REAL = "https://foursight-backend.harshiyer.workers.dev";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const TOKEN = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ username: "demo", clientID: "demo", exp: Math.floor(Date.now() / 1000) + 86400 })}.sig`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const PROFILE = { displayName: "Harsh", handle: "demo", email: "demo@example.com", avatar: "initials", photoUrl: null, signIn: { password: true, google: false }, hideFromLeaderboards: false, handleChangeableFrom: null };

async function session(name, { light = false, width = 390, height = 844, order = 200, pending = [], record = true } = {}) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    colorScheme: light ? "light" : "dark",
    hasTouch: true,
    isMobile: true,
    ...(record ? { recordVideo: { dir: `${OUT}/tmp-${name}`, size: { width, height } } } : {}),
  });
  await ctx.addCookies([{ name: "token", value: TOKEN, url: BASE }, { name: "username", value: "demo", url: BASE }, { name: "clientID", value: "demo-client", url: BASE }]);
  await ctx.addInitScript((t) => {
    try { localStorage.setItem("theme", t); } catch {}
  }, light ? "light" : "dark");
  let queue = [...pending];
  await ctx.route("https://api.invalid/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    const cors = { "access-control-allow-origin": BASE, "access-control-allow-credentials": "true", "access-control-allow-headers": "authorization, content-type", "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS" };
    const json = (status, body, delay = 0) => sleep(delay).then(() => route.fulfill({ status, headers: cors, contentType: "application/json", body: JSON.stringify(body) }));
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors, body: "" });
    console.log(`api[${name}]: ${req.method()} ${p}`);
    if (p.endsWith("/auth/getAccountDetails")) return json(200, { scrips: [{ scrip: "RELIANCE", quantity: 10, buyPrice: 1400 }], orderBook: [], spentCash: 14000, remainingCash: 236000 });
    if (p.endsWith("/transaction/buyScrip") || p.endsWith("/transaction/sellScrip")) return json(order, order >= 400 ? { message: "error" } : { ok: true }, 900);
    if (p.endsWith("/getWatchList")) return json(200, {});
    if (p.includes("/transaction/addWatchlist") || p.includes("/transaction/removeWatchList")) return json(200, {}, 350);
    if (p.endsWith("/me/pending") && req.method() === "GET") return json(200, { queueing: true, orders: queue });
    if (p.includes("/me/pending/") && req.method() === "DELETE") {
      queue = queue.map((o) => (p.endsWith("/" + o.id) ? { ...o, status: "cancelled", doneAt: Date.now() } : o));
      return json(200, { ok: true }, 800);
    }
    if (p.endsWith("/me/profile")) {
      if (req.method() === "PUT") return json(200, { ...PROFILE, ...JSON.parse(req.postData() || "{}") }, 700);
      return json(200, PROFILE);
    }
    if (p.endsWith("/me/orders")) return json(200, { orders: [], nextBefore: null });
    if (p.endsWith("/auth/verifyToken")) return json(200, { ok: true });
    // Prices, charts, market status: the real thing.
    return route.fetch({ url: REAL + p + url.search }).then((r) => route.fulfill({ response: r })).catch(() => route.abort());
  });
  const page = await ctx.newPage();
  lastPage = page;
  page.on("requestfailed", (r) => console.log(`failed[${name}]: ${r.method()} ${r.url()} ${r.failure()?.errorText}`));
  page.on("console", (m) => m.type() === "error" && console.log(`console[${name}]: ${m.text().slice(0, 200)}`));
  const done = async () => {
    await ctx.close();
    await browser.close();
    if (record) {
      const v = readdirSync(`${OUT}/tmp-${name}`).find((f) => f.endsWith(".webm"));
      if (v) renameSync(`${OUT}/tmp-${name}/${v}`, `${OUT}/${name}.webm`);
    }
  };
  return { page, done };
}

async function stock(page, sym = "RELIANCE") {
  await page.goto(`${BASE}/stocks/${sym}`, { waitUntil: "networkidle" }).catch(() => {});
  await page.locator(".trade-bar").waitFor({ timeout: 30000 });
  await sleep(1200);
}

async function orderFlow(name, side, opts) {
  const { page, done } = await session(name, opts);
  try {
  await stock(page);
  await page.locator(".trade-bar button", { hasText: side }).click();
  await sleep(900);
  const sheet = page.locator('[role="dialog"]');
  await sheet.getByLabel("One more").click();
  await sleep(250);
  await sheet.getByLabel("One more").click();
  await sleep(500);
  await page.locator('[role="dialog"] form button[type="submit"]').click();
  await sleep(4200);
  if (opts?.order < 400) {
    await sheet.getByRole("button", { name: "Done" }).click();
    await sleep(1200);
  }
  } catch (e) {
    console.log(`FAILED ${name}: ${e.message.split("\n")[0]}`);
    await page.screenshot({ path: `${OUT}/${name}-failed.png` }).catch(() => {});
  }
  await done();
}

let lastPage = null;
const safe = (fn) =>
  fn().catch(async (e) => {
    console.log(`FAILED: ${e.message.split("\n")[0]} at ${lastPage?.url()}`);
    await lastPage?.screenshot({ path: `${OUT}/failed-${Date.now()}.png` }).catch(() => {});
  });

// 1-3: buying, a night order, and a failed one.
await orderFlow("1-buy", "Buy", { order: 200 });
await orderFlow("2-sell-at-night", "Sell", { order: 202 });
await orderFlow("3-order-fails", "Buy", { order: 500 });
await orderFlow("4-buy-light", "Buy", { order: 200, light: true });

// 5: the watchlist star, on then off.
await safe(async () => {
  const { page, done } = await session("5-watchlist-star");
  await stock(page);
  const star = page.locator(".app-bar button[aria-pressed]");
  await star.click();
  await sleep(2600);
  await star.click();
  await sleep(2400);
  await done();
});

// 6: cancelling an after-hours order.
await safe(async () => {
  const now = Date.now();
  const { page, done } = await session("6-cancel-order", {
    pending: [{ id: 7, symbol: "INFY", side: "BUY", quantity: 4, status: "queued", reason: null, price: null, createdAt: now - 600000, doneAt: null }],
  });
  await page.goto(`${BASE}/portfolio/orders`, { waitUntil: "networkidle" }).catch(() => {});
  await page.getByRole("button", { name: "Cancel" }).waitFor({ timeout: 30000 });
  await sleep(1000);
  await page.getByRole("button", { name: "Cancel" }).click();
  await sleep(2600);
  await done();
});

// 7: saving a setting.
await safe(async () => {
  const { page, done } = await session("7-settings-save");
  await page.goto(`${BASE}/settings`, { waitUntil: "networkidle" }).catch(() => {});
  const f = page.locator("#displayName");
  await f.waitFor({ timeout: 30000 });
  await sleep(800);
  await f.fill("Harsh Iyer");
  await sleep(400);
  await page.locator("form", { has: f }).locator('button[type="submit"]').click();
  await sleep(2600);
  await done();
});

// 8: every toast, at 320px, before and after. Each line must fit without an ellipsis.
const BEFORE = [
  ["success", "Buy order for 5 RELIANCE placed", "It fills when the market opens", "View"],
  ["success", "RELIANCE is on your watchlist", "", "View"],
  ["error", "The order didn't go through. Try again.", "", ""],
  ["error", "Google sign-in didn't work. Please try again.", "", ""],
  ["error", "Usernames need at least 3 characters", "", ""],
  ["error", "Too many tries. Wait a minute and try again.", "", ""],
];
const AFTER = [
  ["success", "Added to watchlist", "", "View"],
  ["success", "Removed from watchlist", "", ""],
  ["success", "Removed TATAMOTORS", "", ""],
  ["success", "Saved 1,248 orders", "", ""],
  ["success", "Account created", "Sign in to start trading", ""],
  ["success", "Google linked", "", ""],
  ["success", "Link copied", "", ""],
  ["error", "Order didn't go through", "Try again in a moment", ""],
  ["error", "Not enough cash", "You have ₹2,36,000.00", ""],
  ["error", "Not enough shares", "You hold 10 shares", ""],
  ["error", "Sign in again to trade", "", ""],
  ["error", "Watchlist didn't update", "Try again in a moment", ""],
  ["error", "Couldn't remove BAJAJFINSV", "Try again in a moment", ""],
  ["error", "It filled before you cancelled", "", ""],
  ["error", "Couldn't cancel", "Try again in a moment", ""],
  ["error", "Download didn't work", "Try again in a moment", ""],
  ["error", "That didn't save", "Try again in a moment", ""],
  ["error", "Couldn't add the password", "Try again in a moment", ""],
  ["error", "Couldn't link Google", "Try again in a moment", ""],
  ["error", "Passwords don't match", "", ""],
  ["error", "Password too short", "Use at least 8 characters", ""],
  ["error", "Username too short", "Use at least 3 characters", ""],
  ["error", "Fill in every field", "", ""],
  ["error", "Fill in both fields", "", ""],
  ["error", "Check your username", "", ""],
  ["error", "Check the email address", "", ""],
  ["error", "Already taken", "That username or email has an account", ""],
  ["error", "Wrong username or password", "", ""],
  ["error", "Too many tries", "Wait a minute, then try again", ""],
  ["error", "Security check failed", "Try again in a moment", ""],
  ["error", "Security check didn't finish", "Try again in a moment", ""],
  ["error", "Something went wrong", "Try again in a moment", ""],
  ["error", "Google sign-in failed", "Try again in a moment", ""],
  ["error", "Google sign-in is down", "Use your password for now", ""],
  ["error", "Google sign-in didn't finish", "Try again in a moment", ""],
];
const report = [];
for (const [label, list, clamp] of [["before", BEFORE, false], ["after", AFTER, true]]) {
  const { page, done } = await session(`toasts-${label}`, { width: 320, height: Math.max(568, list.length * 64 + 40), record: false });
  await page.goto(`${BASE}/stocks`, { waitUntil: "networkidle" }).catch(() => {});
  await sleep(800);
  const res = await page.evaluate(({ list, clamp }) => {
    document.querySelectorAll("body > *").forEach((n) => ((n).style.visibility = "hidden"));
    const host = document.createElement("section");
    host.className = "toaster";
    host.style.cssText = "position:absolute;inset:0 auto auto 0;top:16px;bottom:auto;visibility:visible";
    document.body.appendChild(host);
    const out = [];
    for (const [kind, title, desc, act] of list) {
      const t = document.createElement("div");
      t.className = "toast";
      t.style.animation = "none";
      t.innerHTML = `<span class="toast-icon toast-icon-${kind}"></span><div class="min-w-0 flex-1"><p ${clamp ? "data-toast-title" : ""} class="text-[15px] font-medium leading-tight"></p>${desc ? `<p ${clamp ? "data-toast-detail" : ""} class="mt-0.5 text-[13px] leading-tight text-white/60"></p>` : ""}</div>${act ? `<button class="toast-action">${act}</button>` : ""}`;
      t.querySelector("p").textContent = title;
      if (desc) t.querySelectorAll("p")[1].textContent = desc;
      host.appendChild(t);
      const ps = [...t.querySelectorAll("p")];
      const lines = ps.reduce((n, p) => n + Math.round(p.getBoundingClientRect().height / parseFloat(getComputedStyle(p).lineHeight)), 0);
      out.push({ title, desc, lines, cut: ps.some((p) => p.scrollWidth > p.clientWidth + 1) });
    }
    return out;
  }, { list, clamp });
  await page.screenshot({ path: `${OUT}/toasts-${label}-320px.png`, fullPage: true });
  report.push({ label, res });
  await done();
}
writeFileSync(`${OUT}/toasts.json`, JSON.stringify(report, null, 2));
for (const { label, res } of report) for (const r of res) console.log(`${label}\t${r.lines} lines${r.cut ? " CUT" : ""}\t${r.title} | ${r.desc}`);
process.exit(0);
