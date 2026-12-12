/**
 * The practice trade someone made on the landing page before they had an account.
 * Kept in this browser only, so it can be offered once they sign in.
 */
const KEY = "fs_tried_trade";
const KEEP_DAYS = 7;

export type TriedTrade = { symbol: string; quantity: number; at: number };

export function saveTriedTrade(symbol: string, quantity: number) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ symbol, quantity, at: Date.now() }));
  } catch {}
}

/** The saved trade, if there is one from the last week. */
export function readTriedTrade(): TriedTrade | null {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!t || typeof t.symbol !== "string" || !Number.isInteger(t.quantity) || t.quantity < 1) return null;
    if (Date.now() - Number(t.at) > KEEP_DAYS * 864e5) return null;
    return t;
  } catch {
    return null;
  }
}

export function clearTriedTrade() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
