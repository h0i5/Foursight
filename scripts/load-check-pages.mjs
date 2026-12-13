// Picks which pages the Load check needs for a pull request, so a change to one page
// doesn't wait for every page at every size to load.
//
// Usage: node scripts/load-check-pages.mjs [baseRef]   (default HEAD^1: the pull
//        request's base, when Actions checks out its merge commit)
// Prints for $GITHUB_OUTPUT:
//   pages=<names from scripts/load-check.mjs, comma separated, "all" or "none">
//   motion=1|0     whether the tab bar motion check runs
//   shards=<JSON>  the Actions jobs to split it into (see shards() below)
// With --all in place of baseRef, it prints the full run.
//
// How it decides, file by file (git diff --name-only base HEAD):
//   - Anything every page loads runs everything: the root layout and all it imports
//     (navbar, tab bar, search, theme, fonts, globals.css, shared lib code), files at
//     the app root that apply to every route, proxy.ts, public/, config and package
//     files, and the Load check itself.
//   - A file only some pages import runs those pages, signed in and signed out, at
//     every size and in both themes. It follows imports (static, dynamic, re-exports,
//     "@/" paths) from each page and the layouts above it.
//   - Files no page can load (Markdown, docs, other workflows and scripts, route handlers
//     and code only they import, the og, mcp and md routes, sign-out and sign-in callback
//     redirects, icons) run nothing.
//   - A file it can't place runs everything, so a new page or a path it doesn't
//     understand never slips past.
// If no page is picked, the page check doesn't run: those pages are the same as on main,
// which ran every page after its last merge.
// The tab bar motion check runs on a full run, or when a change reaches home, portfolio or
// watchlist, since it steps the bar between those three.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const rel = (p) => path.relative(ROOT, p).split(path.sep).join("/");
const exists = (p) => fs.existsSync(p) && fs.statSync(p).isFile();

/* ─── The pages the Load check opens (read from scripts/load-check.mjs) ──── */

export function checkedPages(src = fs.readFileSync(path.join(ROOT, "scripts/load-check.mjs"), "utf8")) {
  const out = [];
  for (const list of ["PUBLIC", "PRIVATE"]) {
    const m = src.match(new RegExp(`const ${list} = \\[([\\s\\S]*?)\\n  \\];`));
    if (!m) throw new Error(`Can't find ${list} in scripts/load-check.mjs`);
    for (const [, name, p] of m[1].matchAll(/\["([^"]+)",\s*"([^"]+)"\]/g)) out.push({ name, path: p });
  }
  if (!out.length) throw new Error("No pages found in scripts/load-check.mjs");
  return out;
}

/* ─── Route files for a URL path (Next.js app router) ───────────────────── */

const SPECIAL = ["layout", "template", "loading", "error", "not-found"];
const withExt = (base) => ["tsx", "ts", "jsx", "js"].map((e) => `${base}.${e}`).find(exists);

function routeFiles(urlPath) {
  const segs = urlPath.split("/").filter(Boolean);
  let dir = path.join(ROOT, "app");
  const files = [];
  const special = (d, root) => {
    // The app root's own layout and friends apply to every page, so they're shared.
    if (root) return;
    for (const s of SPECIAL) {
      const f = withExt(path.join(d, s));
      if (f) files.push(f);
    }
  };
  special(dir, true);
  for (let i = 0; i < segs.length; i++) {
    const entries = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
    let next = entries.find((e) => e === segs[i]);
    if (!next) next = entries.find((e) => /^\[[^.]+\]$/.test(e));
    if (!next) {
      const all = entries.find((e) => /^\[\[?\.\.\./.test(e));
      if (all) {
        dir = path.join(dir, all);
        special(dir);
        break;
      }
      // No route: Next.js shows the root not-found page.
      return [withExt(path.join(ROOT, "app/not-found"))].filter(Boolean);
    }
    dir = path.join(dir, next);
    special(dir);
  }
  const page = withExt(path.join(dir, "page"));
  if (!page) return [withExt(path.join(ROOT, "app/not-found"))].filter(Boolean);
  return [...files, page];
}

/* ─── Import graph ─────────────────────────────────────────────────────── */

const IMPORT = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|require\(\s*['"]([^'"]+)['"]\s*\)|@import\s+(?:url\()?['"]([^'"]+)['"]/g;
const EXTS = ["", ".tsx", ".ts", ".jsx", ".js", ".mjs", ".json", ".css", "/index.tsx", "/index.ts", "/index.js"];

function resolve(from, spec) {
  let base;
  if (spec.startsWith("@/")) base = path.join(ROOT, spec.slice(2));
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(from), spec);
  else return null; // a package
  for (const e of EXTS) if (exists(base + e)) return base + e;
  return null;
}

const cache = new Map();
function imports(file) {
  if (cache.has(file)) return cache.get(file);
  const out = [];
  if (/\.(tsx?|jsx?|mjs|css)$/.test(file)) {
    const src = fs.readFileSync(file, "utf8");
    for (const m of src.matchAll(IMPORT)) {
      const spec = m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5];
      const r = spec && resolve(file, spec);
      if (r) out.push(r);
    }
  }
  cache.set(file, out);
  return out;
}

function closure(roots) {
  const seen = new Set();
  const stack = [...roots];
  while (stack.length) {
    const f = stack.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    stack.push(...imports(f));
  }
  return new Set([...seen].map(rel));
}

/* ─── Deciding ─────────────────────────────────────────────────────────── */

// Changing any of these runs everything.
const ALWAYS_ALL = [
  /^scripts\/load-check(-pages)?\.mjs$/,
  /^\.github\/workflows\/load-check\.yml$/,
  /^proxy\.ts$/,
  /^public\//,
  /^(package|package-lock)\.json$/,
  /^(next|postcss|tailwind|eslint)\.config\.(m?js|ts)$/,
  /^tsconfig\.json$/,
  /^components\.json$/,
  /^vercel\.json$/,
  // Rendered around every page: the root's own layout, loading and error screens, and the
  // @modal slot the root layout renders on every route.
  /^app\/(layout|template|loading|error|global-error|default)\.(tsx?|jsx?)$/,
  /^app\/@modal\//,
];

// Changing these alone can't change how a checked page loads.
const NEVER = [
  /\.md$/i,
  /^docs\//,
  /^LICENSE$/,
  /^\.gitignore$/,
  /^\.github\//, // other workflows (load-check.yml is in ALWAYS_ALL, checked first)
  /^scripts\//, // other scripts (load-check*.mjs is in ALWAYS_ALL, checked first)
  /^app\/(og|mcp|md|logout|auth|\.well-known)\//, // image cards, agent and markdown routes, redirects
  /^app\/(sitemap|manifest)\.ts$/,
  /^app\/(favicon\.ico|icon\.svg|apple-icon\.png)$/,
  /^app\/lib\/logo-map\.json$/, // read by the job that fills the logo bucket, not by the site
];

// Route handlers (route.ts) answer requests but never render a page; neither does code only
// they import.
function routeHandlerFiles() {
  const found = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/^route\.(tsx?|jsx?)$/.test(e.name)) found.push(p);
    }
  };
  walk(path.join(ROOT, "app"));
  return closure(found);
}

export function pick(changed) {
  const pages = checkedPages();
  const shared = closure(
    ["app/layout.tsx", "app/layout.ts", "proxy.ts"].map((f) => path.join(ROOT, f)).filter(exists),
  );
  const byPage = new Map();
  for (const p of pages) {
    const c = closure(routeFiles(p.path));
    byPage.set(p.name, new Set([...(byPage.get(p.name) ?? []), ...c]));
  }

  const handlers = routeHandlerFiles();

  const reasons = [];
  const picked = new Set();
  let all = false;
  for (const f of changed) {
    if (ALWAYS_ALL.some((r) => r.test(f))) {
      all = true;
      reasons.push(`${f}: every page`);
      continue;
    }
    if (shared.has(f)) {
      all = true;
      reasons.push(`${f}: loaded by the root layout, so every page`);
      continue;
    }
    const hit = [...byPage].filter(([, c]) => c.has(f)).map(([n]) => n);
    if (hit.length) {
      hit.forEach((n) => picked.add(n));
      reasons.push(`${f}: ${hit.join(", ")}`);
      continue;
    }
    if (NEVER.some((r) => r.test(f)) || handlers.has(f)) {
      reasons.push(`${f}: no page loads it`);
      continue;
    }
    all = true;
    reasons.push(`${f}: not imported by any checked page, so every page to be safe`);
  }

  if (all) return { pages: "all", motion: true, reasons };
  if (!picked.size) {
    reasons.push("nothing a page loads changed, so no page check (main runs every page after merging)");
    return { pages: "none", motion: false, reasons };
  }
  const motion = ["home", "portfolio", "watchlist"].some((n) => picked.has(n));
  return { pages: [...picked].sort().join(","), motion, reasons };
}

// How the Load check splits the work across Actions jobs. Every page, or more than three, runs
// as six jobs side by side, one per screen size and theme, three pages at a time in each. A few
// pages run as one job, all sizes side by side, so a small change doesn't take six runners.
// The tab bar motion check gets a job of its own, so it runs beside the page checks instead of
// adding its half a minute to the end of one of them. check says whether a job runs the page check.
const SIZES = ["390x844", "1440x900", "1920x1080"];
const THEMES = ["light", "dark"];
export function shards({ pages, motion }) {
  if (pages === "none") return [];
  const few = pages !== "all" && pages.split(",").length <= 3;
  const out = few
    ? [{ name: "pages", sizes: SIZES.join(","), themes: THEMES.join(","), workers: 1, check: true, motion: false }]
    : SIZES.flatMap((size) =>
        THEMES.map((theme) => ({ name: `${size.split("x")[0]}-${theme}`, sizes: size, themes: theme, workers: 3, check: true, motion: false })),
      );
  if (motion) out.push({ name: "tab bar motion", sizes: "390x844", themes: "dark", workers: 1, check: false, motion: true });
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv[2] === "--all") {
    console.error("every page");
    const all = { pages: "all", motion: true };
    console.log("pages=all\nmotion=1");
    console.log(`shards=${JSON.stringify(shards(all))}`);
    process.exit(0);
  }
  const base = process.argv[2] || "HEAD^1";
  const changed = execFileSync("git", ["diff", "--name-only", base, "HEAD"], { encoding: "utf8" })
    .split("\n")
    .filter(Boolean);
  const picked = pick(changed);
  for (const r of picked.reasons) console.error(r);
  console.log(`pages=${picked.pages}`);
  console.log(`motion=${picked.motion ? 1 : 0}`);
  console.log(`shards=${JSON.stringify(shards(picked))}`);
}
