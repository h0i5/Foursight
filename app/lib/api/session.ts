/**
 * The signed-in user's session, kept in cookies so the proxy can read the
 * token too. Only the browser writes these; nothing here is trusted by the
 * server, which checks the token's signature on every call.
 */

export type TokenClaims = {
  username?: string;
  clientID?: string;
  email?: string;
  exp?: number;
  [k: string]: unknown;
};

const COOKIES = ["token", "clientID", "username", "email"] as const;
/** Treat a token this close to expiry as expired, so a call doesn't fail halfway. */
const SKEW_SECONDS = 30;

/** Reads a JWT's claims without checking the signature (the server does that). */
export function decodeJwt(token: string | undefined | null): TokenClaims | null {
  if (!token) return null;
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    // base64url to base64: every - and _ (the old code replaced only the first), plus padding.
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    const claims = JSON.parse(new TextDecoder().decode(bytes));
    return claims && typeof claims === "object" ? claims : null;
  } catch {
    return null;
  }
}

export function isExpired(claims: TokenClaims | null, nowMs = Date.now()): boolean {
  if (!claims) return true;
  if (typeof claims.exp !== "number") return false;
  return claims.exp - SKEW_SECONDS <= nowMs / 1000;
}

function readCookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  for (const pair of document.cookie.split(";")) {
    const i = pair.indexOf("=");
    if (i < 0) continue;
    if (pair.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(pair.slice(i + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

function writeCookie(name: string, value: string, expires: Date) {
  if (typeof document === "undefined") return;
  const secure = typeof location !== "undefined" && location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Expires=${expires.toUTCString()}; SameSite=Lax${secure}`;
}

/** Saves a token from login or Google sign-in. Returns false if the token is unusable. */
export function saveSession(token: string): boolean {
  const claims = decodeJwt(token);
  if (!claims || isExpired(claims)) return false;
  const expires =
    typeof claims.exp === "number" ? new Date(claims.exp * 1000) : new Date(Date.now() + 7 * 24 * 3600 * 1000);
  writeCookie("token", token, expires);
  // The rest are conveniences for the UI; the token's claims are the source.
  if (claims.clientID) writeCookie("clientID", String(claims.clientID), expires);
  if (claims.username) writeCookie("username", String(claims.username), expires);
  if (claims.email) writeCookie("email", String(claims.email), expires);
  return true;
}

/** Signs out on this device by removing every session cookie. */
export function clearSession() {
  for (const name of COOKIES) writeCookie(name, "", new Date(0));
}

/** The current token, or undefined when signed out or expired (an expired one is cleared). */
export function getToken(): string | undefined {
  const token = readCookie("token");
  if (!token) return undefined;
  if (isExpired(decodeJwt(token))) {
    clearSession();
    return undefined;
  }
  return token;
}

export function currentUser(): { username: string; clientID: string; email?: string } | null {
  const claims = decodeJwt(getToken());
  if (!claims?.username || !claims.clientID) return null;
  return {
    username: String(claims.username),
    clientID: String(claims.clientID),
    email: claims.email ? String(claims.email) : undefined,
  };
}
