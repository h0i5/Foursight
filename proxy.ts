import { NextResponse, type NextRequest } from "next/server";
import { API_URL } from "./app/lib/config";
import { isExpired, parseJwt } from "./app/lib/session";

/**
 * Next.js 16 renamed middleware to proxy (it runs on Node.js).
 * Signed-in visitors skip the landing and sign-in pages; signed-out ones
 * are sent from the dashboard to sign in. Portfolio, orders and watchlist
 * show their own sign-in prompt (RequireLogin), so they aren't redirected,
 * but a token the server rejects is cleared there too.
 */
const PRIVATE = ["/dashboard"];
const SIGNED_OUT_ONLY = ["/", "/login", "/signup"];
const SESSION_COOKIES = ["token", "clientID", "username", "email"];

/** true or false from the server; null when it couldn't be asked. */
async function tokenIsValid(token: string): Promise<boolean | null> {
  // An expired or unreadable token is settled without a network call.
  if (isExpired(parseJwt(token))) return false;
  try {
    const res = await fetch(`${API_URL}/auth/verifyToken`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (res.ok) return true;
    return res.status === 401 ? false : null;
  } catch {
    return null;
  }
}

const redirect = (req: NextRequest, path: string) => NextResponse.redirect(new URL(path, req.url));

export async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const isPrivate = PRIVATE.some((p) => path === p || path.startsWith(`${p}/`));
  const token = req.cookies.get("token")?.value;

  if (!token) return isPrivate ? redirect(req, "/login") : NextResponse.next();

  const valid = await tokenIsValid(token);
  // The API is unreachable: let the page load and show its own error rather
  // than signing everyone out.
  if (valid === null) return NextResponse.next();

  if (!valid) {
    const res = isPrivate ? redirect(req, "/login") : NextResponse.next();
    for (const name of SESSION_COOKIES) res.cookies.delete(name);
    return res;
  }
  if (SIGNED_OUT_ONLY.includes(path)) return redirect(req, "/dashboard");
  return NextResponse.next();
}

export const config = {
  // Portfolio, orders and watchlist are checked too, so an expired sign-in is cleared and
  // they show their sign-in prompt instead of a load error.
  matcher: ["/", "/login", "/signup", "/dashboard/:path*", "/portfolio/:path*", "/watchlist"],
};
