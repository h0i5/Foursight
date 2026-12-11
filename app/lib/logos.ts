/**
 * Company logos we've already seen, by symbol.
 *
 * Only some backend lists (top movers, market cap) carry a logo. Every list
 * that does hands its logos to rememberLogos, and Avatar looks a symbol up
 * here when its own caller has none, so the stock page, search, watchlist
 * and portfolio show the same logo. Kept in localStorage between visits.
 */
const KEY = "fs-logos:v1";
const MAX = 800;

let map: Map<string, string> | null = null;
const subs = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

const ok = (u: unknown): u is string => typeof u === "string" && u.startsWith("https://");

function load(): Map<string, string> {
  if (map) return map;
  map = new Map();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
    for (const [k, v] of Object.entries(saved)) if (ok(v)) map.set(k, v);
  } catch {
    /* storage blocked or corrupt: start empty */
  }
  return map;
}

export function rememberLogos(rows: { symbol: string; logoUrl?: string }[]) {
  if (typeof window === "undefined") return;
  const m = load();
  let changed = false;
  for (const r of rows) {
    if (!ok(r.logoUrl) || m.get(r.symbol) === r.logoUrl) continue;
    m.delete(r.symbol);
    m.set(r.symbol, r.logoUrl);
    changed = true;
  }
  if (!changed) return;
  while (m.size > MAX) m.delete(m.keys().next().value as string);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(m)));
    } catch {
      /* storage full or blocked: the in-memory copy still works */
    }
  }, 400);
  subs.forEach((f) => f());
}

export function subscribeLogos(f: () => void) {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
}

/** A logo seen in an earlier list, on the client only. */
export function seenLogo(symbol: string): string | undefined {
  return typeof window === "undefined" ? undefined : load().get(symbol);
}

export const isLogoUrl = ok;
