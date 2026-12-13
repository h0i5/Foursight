// Temporary: records the sign-in page's Google button at phone size, before and after this
// branch, for review. Removed before merge.
// Google's real account button needs a signed-in Google session, so a stand-in for Google's
// script is served here. It behaves the way Google's does: it first draws a plain button in
// the page, then loads a frame from accounts.google.com (here: "Continue as Harsh") and swaps
// it in once the frame is ready. The frame is a light page with a transparent background,
// as Google's is.
// Usage: node google-clips.mjs <beforeUrl> <afterUrl> <outDir>
import { chromium } from "playwright";
import { mkdirSync, readdirSync, renameSync } from "node:fs";

const [BEFORE, AFTER, OUT] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const GSI_STUB = `(() => {
  let cfg = {};
  const id = {
    initialize(c) { cfg = c; },
    renderButton(el, o) {
      const box = document.createElement("div");
      box.className = "S9gUrf-YoZ4jf";
      box.style.position = "relative";
      const dark = o.theme !== "outline";
      // Google's plain button, drawn in the page first.
      const plain = document.createElement("div");
      plain.setAttribute("role", "button");
      plain.style.cssText = "height:40px;width:" + o.width + "px;border-radius:20px;display:flex;align-items:center;justify-content:center;gap:10px;font:500 14px Roboto,Arial,sans-serif;box-sizing:border-box;" +
        (dark ? "background:#131314;color:#e3e3e3;border:1px solid #8e918f;" : "background:#fff;color:#1f1f1f;border:1px solid #747775;");
      plain.innerHTML = '<span style="width:20px;height:20px;border-radius:50%;background:conic-gradient(#ea4335 0 25%,#fbbc05 0 50%,#34a853 0 75%,#4285f4 0)"></span>Continue with Google';
      const frame = document.createElement("iframe");
      frame.src = "https://accounts.google.com/gsi/button?theme=" + (dark ? "dark" : "light") + "&w=" + o.width;
      frame.title = "Sign in with Google Button";
      frame.style.cssText = "display:block;position:relative;top:0;left:0;height:0;width:0;border:0";
      box.appendChild(plain);
      box.appendChild(frame);
      el.appendChild(box);
      frame.addEventListener("load", () => setTimeout(() => {
        frame.style.width = (o.width + 20) + "px";
        frame.style.height = "44px";
        requestAnimationFrame(() => requestAnimationFrame(() => plain.remove()));
      }, 250));
    },
  };
  window.google = { accounts: { id } };
})();`;

const frameHtml = (dark, w) => `<!doctype html><html><head><meta charset="utf-8"></head>
<body style="margin:0;background:transparent;display:flex;align-items:center;justify-content:center;height:44px;font-family:Roboto,Arial,sans-serif">
<div style="box-sizing:border-box;width:${w}px;height:40px;border-radius:20px;display:flex;align-items:center;padding:0 4px 0 8px;gap:10px;${dark ? "background:#202124;color:#e8eaed;border:1px solid #5f6368" : "background:#fff;color:#3c4043;border:1px solid #dadce0"}">
<span style="width:26px;height:26px;border-radius:50%;background:#7a8a6a;color:#fff;display:flex;align-items:center;justify-content:center;font-size:13px">H</span>
<span style="flex:1;line-height:1.15"><span style="display:block;font-size:13px;font-weight:500">Continue as Harsh</span><span style="display:block;font-size:12px;opacity:.85">harsh@example.com ▾</span></span>
<span style="width:32px;height:32px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;border:1px solid #dadce0"><span style="width:18px;height:18px;border-radius:50%;background:conic-gradient(#ea4335 0 25%,#fbbc05 0 50%,#34a853 0 75%,#4285f4 0)"></span></span>
</div></body></html>`;

async function record(name, base, light) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 600 },
    deviceScaleFactor: 2,
    colorScheme: light ? "light" : "dark",
    hasTouch: true,
    isMobile: true,
    recordVideo: { dir: `${OUT}/tmp-${name}`, size: { width: 390, height: 600 } },
  });
  await ctx.addInitScript((t) => {
    try { localStorage.setItem("theme", t); } catch {}
    if (!("IdentityCredential" in window)) window.IdentityCredential = function IdentityCredential() {};
  }, light ? "light" : "dark");
  const cors = { "access-control-allow-origin": "*" };
  await ctx.route("https://api.invalid/**", async (route) => {
    const p = new URL(route.request().url()).pathname;
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...cors, "access-control-allow-headers": "*" }, body: "" });
    if (p.endsWith("/auth/oauth/google/fedcm")) {
      await sleep(500);
      return route.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify({ clientId: "stand-in.apps.googleusercontent.com", nonce: "n" }) });
    }
    return route.fulfill({ status: 200, headers: cors, contentType: "application/json", body: "{}" });
  });
  await ctx.route("https://accounts.google.com/gsi/client", async (route) => {
    await sleep(400);
    return route.fulfill({ status: 200, contentType: "text/javascript", body: GSI_STUB });
  });
  await ctx.route("https://accounts.google.com/gsi/button**", async (route) => {
    const u = new URL(route.request().url());
    await sleep(900);
    return route.fulfill({ status: 200, contentType: "text/html", body: frameHtml(u.searchParams.get("theme") === "dark", Number(u.searchParams.get("w"))) });
  });
  const page = await ctx.newPage();
  page.on("console", (m) => m.type() === "error" && console.log(`console[${name}]: ${m.text().slice(0, 200)}`));
  await sleep(300);
  await page.goto(`${base}/login`, { waitUntil: "commit" });
  await sleep(4500);
  await page.screenshot({ path: `${OUT}/${name}-end.png` });
  await ctx.close();
  await browser.close();
  const v = readdirSync(`${OUT}/tmp-${name}`).find((f) => f.endsWith(".webm"));
  if (v) renameSync(`${OUT}/tmp-${name}/${v}`, `${OUT}/${name}.webm`);
}

for (const light of [false, true]) {
  const t = light ? "light" : "dark";
  await record(`before-${t}`, BEFORE, light);
  await record(`after-${t}`, AFTER, light);
}
