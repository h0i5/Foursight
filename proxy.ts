import { NextResponse, type NextRequest } from "next/server";
import { API_V1 } from "./app/lib/api/config";
import { decodeJwt, isExpired } from "./app/lib/api/session";

/**
 * Next.js 16 renamed middleware to proxy (it runs on Node.js). This keeps
 * signed-out visitors off account pages and sends signed-in ones from the
 * landing and sign-in pages to the dashboard.
 */

const PRIVATE = ["/dashboard", "/portfolio", "/watchlist"];
const SIGNED_OUT_ONLY = ["/", "/login", "/signup"];
const SESSION_COOKIES = ["token", "clientID", "username", "email"];

/** true or false from the server; null when it couldn't be asked. */
async function tokenIsValid(token: string): Promise<boolean | null> {
  // An expired or unreadable token is settled without a network call.
  if (isExpired(decodeJwt(token))) return false;
  try {
    const res = await fetch(`${API_V1}/auth/verifyToken`, {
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

function redirect(req: NextRequest, path: string) {
  return NextResponse.redirect(new URL(path, req.url));
}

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
  matcher: ["/", "/login", "/signup", "/dashboard/:path*", "/portfolio/:path*", "/watchlist/:path*"],
};
