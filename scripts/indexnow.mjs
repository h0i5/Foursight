#!/usr/bin/env node
/**
 * Tells IndexNow (Bing, Yandex, Seznam, Naver and others) which public pages are new or
 * changed after a production deploy, so they're re-crawled within minutes, not weeks.
 *
 *   node scripts/indexnow.mjs [--dry]
 *
 * Env: SITE_URL (default https://foursight.harshiyer.in), BEFORE and AFTER (git commits of
 * the last submitted deploy and this one), STATE_DIR (where the last run's sitemap is kept).
 *
 * What gets sent:
 *  - pages in the live sitemap that weren't in the last run's (new stocks, new indices);
 *  - every page but the stock pages when the site's code changed between BEFORE and AFTER;
 *  - every stock page too when the stock page itself changed.
 * The key is public by design: IndexNow checks it at /<key>.txt on the site.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SITE = (process.env.SITE_URL || "https://foursight.harshiyer.in").replace(/\/+$/, "");
const HOST = new URL(SITE).hostname;
const DRY = process.argv.includes("--dry");
const STATE = process.env.STATE_DIR || ".indexnow";
const BEFORE = process.env.BEFORE || "";
const AFTER = process.env.AFTER || "HEAD";
const MAX_PER_REQUEST = 10_000;

const keyFile = readdirSync("public").find((f) => /^[0-9a-f]{32}\.txt$/.test(f));
if (!keyFile) throw new Error("No IndexNow key file (public/<32 hex>.txt) found.");
const KEY = keyFile.replace(/\.txt$/, "");

async function liveSitemap() {
  const res = await fetch(`${SITE}/sitemap.xml`, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`sitemap.xml answered ${res.status}`);
  const xml = await res.text();
  const urls = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, "&"));
  if (urls.length < 10) throw new Error(`sitemap.xml lists only ${urls.length} pages; not trusting it.`);
  return urls;
}

/** Files changed between the last submitted deploy and this one, or null when unknown. */
function changedFiles() {
  if (!BEFORE) return null;
  try {
    return execFileSync("git", ["diff", "--name-only", BEFORE, AFTER], { encoding: "utf8" }).split("\n").filter(Boolean);
  } catch {
    return null;
  }
}

async function keyIsLive() {
  const res = await fetch(`${SITE}/${KEY}.txt`, { signal: AbortSignal.timeout(15_000) }).catch(() => null);
  return !!res?.ok && (await res.text()).trim() === KEY;
}

const isStock = (u) => new URL(u).pathname.startsWith("/stocks/");

const urls = await liveSitemap();
const prevPath = join(STATE, "urls.txt");
const prev = existsSync(prevPath) ? new Set(readFileSync(prevPath, "utf8").split("\n").filter(Boolean)) : null;
const files = changedFiles();

const send = new Set();
const reasons = [];

const fresh = prev ? urls.filter((u) => !prev.has(u)) : urls;
fresh.forEach((u) => send.add(u));
if (fresh.length) reasons.push(`${fresh.length} ${prev ? "new" : "first-time"} pages`);

const siteCode = (f) => /^(app|public|next\.config\.mjs)/.test(f) && !f.startsWith("app/components/symbols");
if (files === null || files.some(siteCode)) {
  const core = urls.filter((u) => !isStock(u));
  core.forEach((u) => send.add(u));
  for (const extra of ["/llms.txt", "/llms-full.txt"]) send.add(SITE + extra);
  reasons.push(files === null ? "no earlier deploy to compare with" : "site code changed");
}
if (files?.some((f) => f.startsWith("app/stocks/[...symbol]/"))) {
  urls.filter(isStock).forEach((u) => send.add(u));
  reasons.push("the stock page changed");
}

const list = [...send].filter((u) => new URL(u).hostname === HOST);
console.log(`${list.length} URLs to submit (${reasons.join("; ") || "nothing changed"}).`);

if (list.length && !DRY) {
  if (!(await keyIsLive())) throw new Error(`${SITE}/${KEY}.txt isn't live yet; IndexNow would reject the key.`);
  for (let i = 0; i < list.length; i += MAX_PER_REQUEST) {
    const urlList = list.slice(i, i + MAX_PER_REQUEST);
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList }),
      signal: AbortSignal.timeout(30_000),
    });
    // 200 and 202 both mean accepted; 202 means the key is still being checked.
    if (res.status !== 200 && res.status !== 202) {
      throw new Error(`IndexNow answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
    }
    console.log(`Submitted ${urlList.length} URLs (HTTP ${res.status}).`);
  }
} else if (DRY) {
  console.log(list.slice(0, 20).join("\n"));
}

if (!DRY) {
  mkdirSync(STATE, { recursive: true });
  writeFileSync(prevPath, urls.join("\n") + "\n");
  writeFileSync(join(STATE, "sha.txt"), execFileSync("git", ["rev-parse", AFTER], { encoding: "utf8" }));
}
