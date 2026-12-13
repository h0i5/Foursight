import { getCookie, setCookie } from "cookies-next";

export type TokenClaims = {
  username?: string;
  clientID?: string;
  email?: string;
  exp?: number;
  [k: string]: unknown;
};

/**
 * Decode a JWT's payload (no verification; the server does that).
 * Handles every base64url character, missing padding and non-ASCII names.
 * Runs in the browser and in the Next.js proxy.
 */
export function parseJwt(token: string | undefined | null): TokenClaims | undefined {
  const part = token?.split(".")[1];
  if (!part) return undefined;
  try {
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
    const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
    const claims = JSON.parse(new TextDecoder().decode(bytes));
    return claims && typeof claims === "object" ? claims : undefined;
  } catch {
    return undefined;
  }
}

/** True when the token has no readable claims or expires within 30 seconds. */
export function isExpired(claims: TokenClaims | undefined, nowMs = Date.now()): boolean {
  if (!claims) return true;
  if (typeof claims.exp !== "number") return false;
  return claims.exp - 30 <= nowMs / 1000;
}

/** Cookie expiry for a token: its own exp, or 7 days when it has none. */
export function tokenExpiry(token: string): Date {
  const exp = parseJwt(token)?.exp;
  return typeof exp === "number" ? new Date(exp * 1000) : new Date(Date.now() + 7 * 24 * 3600 * 1000);
}

export function username(): string {
  return parseJwt(getCookie("token") as string | undefined)?.username ?? "";
}

/**
 * The signed-in account's client ID, from the token itself. Every sign-in path sets the
 * token, but password sign-in used to set only the token cookie, so the separate clientID
 * cookie can be missing for a perfectly good session. The token is the one to trust.
 */
export function sessionClientId(): string {
  const token = getCookie("token") as string | undefined;
  const fromToken = parseJwt(token)?.clientID;
  if (typeof fromToken === "string" && fromToken) return fromToken;
  return token ? String(getCookie("clientID") ?? "") : "";
}

/**
 * Options for the sign-in cookies: they expire with the token, go only over HTTPS on the
 * live site, and aren't sent when another site links or posts here (SameSite=Lax).
 */
export function cookieOptions(token: string) {
  const https = typeof location !== "undefined" && location.protocol === "https:";
  return { expires: tokenExpiry(token), sameSite: "lax" as const, secure: https, path: "/" };
}

/** Stores a signed-in session in the cookies the rest of the site reads. */
export function saveSession(s: { token: string; clientID: string; username: string; email?: string | null }) {
  const opts = cookieOptions(s.token);
  setCookie("token", s.token, opts);
  setCookie("clientID", s.clientID, opts);
  setCookie("username", s.username, opts);
  if (s.email) setCookie("email", s.email, opts);
}
