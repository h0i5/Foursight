import { username } from "./session";

/**
 * The symbols on the signed-in user's watchlist, remembered in this browser so a stock
 * page can show a filled star without asking the server (which would price every stock
 * on the list). Pages that load the full watchlist refresh it.
 */
const KEY = "fs-watch:v1";

type Saved = { user: string; symbols: string[] };

export function cachedWatchlist(): Set<string> | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null;
    return saved && saved.user === username() ? new Set(saved.symbols) : null;
  } catch {
    return null;
  }
}

export function saveWatchlist(symbols: Iterable<string>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ user: username(), symbols: [...symbols] } satisfies Saved));
  } catch {}
}

export function rememberFollow(symbol: string, on: boolean) {
  const set = cachedWatchlist();
  if (!set) return;
  if (on) set.add(symbol);
  else set.delete(symbol);
  saveWatchlist(set);
}
