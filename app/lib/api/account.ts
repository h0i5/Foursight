/**
 * Sign-in and the signed-in user's account. Pages call these instead of
 * building requests, so status codes are read in one place. Today they use
 * the v1 routes, which both the live Worker and the revamp serve.
 */
import { API_V1 } from "./config";
import { ApiError, request } from "./http";
import { clearSession, getToken, saveSession } from "./session";
import { toMillis } from "./format";
import { toQuote, type Quote } from "./market";

type Signal = { signal?: AbortSignal };

/**
 * The site has always sent the SHA-256 of the password, and the server
 * stores a hash of that. Keep it, or every existing password stops working.
 * WebCrypto replaces the Node `crypto` polyfill the pages used to bundle.
 */
export async function hashForTransport(password: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(password));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The rule the sign-up form has always used. */
export const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,}$/;

/** Thrown for anything the user can fix or should be told about. */
export class AccountError extends Error {
  constructor(
    readonly code:
      | "signed_out"
      | "wrong_credentials"
      | "taken"
      | "too_many_attempts"
      | "insufficient_funds"
      | "insufficient_shares"
      | "not_held"
      | "already_in_watchlist"
      | "watchlist_full"
      | "no_price"
      | "invalid"
      | "upgrading"
      | "unavailable",
    message: string,
  ) {
    super(message);
    this.name = "AccountError";
  }
}

function requireToken(): string {
  const token = getToken();
  if (!token) throw new AccountError("signed_out", "Please sign in again");
  return token;
}

/** Maps errors every account call can get. Call-specific codes are mapped first by the caller. */
function common(err: unknown): never {
  if (err instanceof AccountError) throw err;
  if (err instanceof ApiError) {
    if (err.status === 401) {
      clearSession();
      throw new AccountError("signed_out", "Your session has ended. Please sign in again.");
    }
    if (err.status === 400) throw new AccountError("invalid", err.message);
    if (err.status === 429) throw new AccountError("too_many_attempts", err.message);
    if (err.status === 503 && /upgrad/i.test(err.message)) throw new AccountError("upgrading", err.message);
    if (err.status === 502 || err.status === 503) throw new AccountError("no_price", "No live price right now. Try again shortly.");
    throw new AccountError("unavailable", err.status === 0 ? err.message : "Something went wrong. Please try again.");
  }
  throw err;
}

export async function login(username: string, password: string): Promise<void> {
  try {
    const r = await request<{ token?: string }>(`${API_V1}/login`, {
      body: { username: username.trim(), password: await hashForTransport(password) },
    });
    if (!r?.token || !saveSession(r.token)) throw new AccountError("unavailable", "Sign-in failed. Please try again.");
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) throw new AccountError("wrong_credentials", "Incorrect username or password");
    common(err);
  }
}

export async function register(username: string, email: string, password: string): Promise<void> {
  try {
    await request(`${API_V1}/register`, {
      body: { username: username.trim(), email: email.trim(), password: await hashForTransport(password) },
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) throw new AccountError("taken", "That username or email is already in use");
    common(err);
  }
}

/** Full-page redirect target for "Sign in with Google". */
export const googleSignInUrl = () => `${API_V1}/auth/oauth/google`;

export function logout() {
  clearSession();
}

export type Holding = { symbol: string; quantity: number; avgPrice: number };
export type Order = { id: string; symbol: string; side: "BUY" | "SELL"; quantity: number; price: number; time: number | null };
export type Account = {
  cash: number;
  /** What the current holdings cost. */
  invested: number;
  holdings: Holding[];
  /** Newest first. */
  orders: Order[];
};

const num = (v: unknown): number => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : 0;
};

function toHoldings(raw: unknown): Holding[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((h: any) => ({ symbol: String(h?.scrip ?? ""), quantity: num(h?.quantity), avgPrice: num(h?.buyPrice) }))
    .filter((h) => h.symbol && h.quantity > 0);
}

export async function getAccount(opts: Signal = {}): Promise<Account> {
  try {
    const r = await request<any>(`${API_V1}/auth/getAccountDetails`, { token: requireToken(), ...opts });
    const orders: Order[] = (Array.isArray(r?.orderBook) ? r.orderBook : []).map((o: any, i: number) => ({
      id: String(o?.id ?? i),
      symbol: String(o?.scrip ?? ""),
      side: String(o?.type).toUpperCase() === "SELL" ? "SELL" : "BUY",
      quantity: num(o?.quantity),
      price: num(o?.price),
      time: toMillis(o?.time),
    }));
    // The server lists oldest first; sort so pages never depend on that.
    orders.sort((a, b) => (b.time ?? 0) - (a.time ?? 0));
    return { cash: num(r?.remainingCash), invested: num(r?.spentCash), holdings: toHoldings(r?.scrips), orders };
  } catch (err) {
    common(err);
  }
}

export type Position = Holding & {
  price: number;
  value: number;
  pnl: number;
  pnlPct: number | null;
  dayChange: number;
  dayChangePct: number;
  /** No live price: valued at cost. */
  priceUnavailable: boolean;
};
export type Portfolio = { cash: number; invested: number; value: number; pnl: number; netWorth: number; positions: Position[] };

/** Holdings valued at live prices, plus cash and totals. */
export async function getPortfolio(opts: Signal = {}): Promise<Portfolio> {
  try {
    const token = requireToken();
    const [details, profit] = await Promise.all([
      request<any>(`${API_V1}/getPortfolioDetails`, { token, ...opts }),
      request<any>(`${API_V1}/transaction/getAccountProfit`, { token, ...opts }),
    ]);
    const live = new Map<string, any>();
    for (const p of Array.isArray(profit?.profitArray) ? profit.profitArray : []) live.set(String(p?.scrip), p);
    let invested = 0;
    let value = 0;
    const positions: Position[] = toHoldings(details?.scrips).map((h) => {
      const p = live.get(h.symbol);
      const price = num(p?.ltp) || h.avgPrice;
      const cost = h.avgPrice * h.quantity;
      const worth = price * h.quantity;
      invested += cost;
      value += worth;
      return {
        ...h,
        price,
        value: worth,
        pnl: worth - cost,
        pnlPct: cost > 0 ? ((worth - cost) / cost) * 100 : null,
        dayChange: num(p?.dayChange) * h.quantity,
        dayChangePct: num(p?.dayChangePerc),
        priceUnavailable: !p || Boolean(p?.priceUnavailable) || !num(p?.ltp),
      };
    });
    const cash = num(details?.remainingCash);
    // Sums of rupee floats drift by fractions of a paisa; round the totals.
    const r2 = (n: number) => Math.round(n * 100) / 100;
    return { cash, invested: r2(invested), value: r2(value), pnl: r2(value - invested), netWorth: r2(cash + value), positions };
  } catch (err) {
    common(err);
  }
}

export type OrderResult = { symbol: string; quantity: number; price: number | null; source: string | null };

async function order(path: "buyScrip" | "sellScrip", symbol: string, quantity: number): Promise<OrderResult> {
  if (!Number.isInteger(quantity) || quantity < 1) throw new AccountError("invalid", "Enter a whole number of shares");
  try {
    const r = await request<any>(`${API_V1}/transaction/${path}`, {
      token: requireToken(),
      body: { scrip: symbol, quantity },
      timeoutMs: 20_000,
    });
    const price = typeof r?.price === "number" ? r.price : null;
    return { symbol, quantity, price, source: typeof r?.priceSource === "string" ? r.priceSource : null };
  } catch (err) {
    // The v1 routes answer 401 for a short balance too. Its message says so;
    // a 401 for a bad token doesn't.
    if (err instanceof ApiError && err.status === 401 && /insufficient/i.test(err.message)) {
      throw path === "buyScrip"
        ? new AccountError("insufficient_funds", "Not enough cash for this order")
        : new AccountError("insufficient_shares", "You don't hold that many shares");
    }
    if (err instanceof ApiError && err.status === 404 && path === "sellScrip") {
      throw new AccountError("not_held", "You don't hold this stock");
    }
    common(err);
  }
}

/** Market buy at the live price. */
export const buy = (symbol: string, quantity: number) => order("buyScrip", symbol, quantity);
/** Market sell at the live price. */
export const sell = (symbol: string, quantity: number) => order("sellScrip", symbol, quantity);

export type WatchItem = { symbol: string; quote: Quote | null };

export async function getWatchlist(opts: Signal = {}): Promise<WatchItem[]> {
  try {
    const r = await request<Record<string, any>>(`${API_V1}/getWatchList`, { token: requireToken(), ...opts });
    return Object.entries(r && typeof r === "object" ? r : {}).map(([symbol, raw]) => ({ symbol, quote: toQuote(symbol, raw) }));
  } catch (err) {
    common(err);
  }
}

export async function addToWatchlist(symbol: string): Promise<void> {
  try {
    await request(`${API_V1}/transaction/addWatchlist`, { token: requireToken(), body: { scrip: symbol } });
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) throw new AccountError("already_in_watchlist", "Already in your watchlist");
    if (err instanceof ApiError && err.status === 400 && /full|limit/i.test(err.message)) {
      throw new AccountError("watchlist_full", err.message);
    }
    common(err);
  }
}

export async function removeFromWatchlist(symbol: string): Promise<void> {
  try {
    await request(`${API_V1}/transaction/removeWatchList`, { token: requireToken(), body: { scrip: symbol } });
  } catch (err) {
    // Already gone is the outcome the user wanted.
    if (err instanceof ApiError && err.status === 404) return;
    common(err);
  }
}
