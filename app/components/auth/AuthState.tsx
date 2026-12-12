"use client";
import { getCookie } from "cookies-next";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { isExpired, parseJwt } from "@/app/lib/session";

/*
 * How the page knows who's signed in before it paints.
 *
 * Most pages are static HTML, so the server can't know. A tiny script in <head> (AUTH_SCRIPT)
 * reads the token cookie before the first paint and sets <html data-auth="in"|"out">. Anything
 * that differs by sign-in state is rendered for both states in the server HTML, each wrapped in
 * `.auth-in` or `.auth-out`, and CSS (globals.css) shows only the right one. So a signed-in
 * visitor never sees "Sign in" first, and nothing moves when React takes over.
 *
 * Once the page runs in the browser, <AuthSwitch> drops the hidden branch, so signed-in parts
 * don't mount (or fetch) for signed-out visitors after the first render.
 *
 * Signed in means: a token cookie whose expiry, if it has one, is more than 30 seconds away.
 * The script and isSignedIn() below must agree, or the page would swap after it loads.
 */

/** Runs in <head> before anything paints. Keep it in step with isSignedIn(). */
export const AUTH_SCRIPT = `(function(){var a="out";try{var m=document.cookie.match(/(?:^|;\\s*)token=([^;]+)/);if(m){a="in";var p=decodeURIComponent(m[1]).split(".")[1];if(!p)a="out";else{var c=JSON.parse(atob(p.replace(/-/g,"+").replace(/_/g,"/")));if(typeof c.exp==="number"&&c.exp-30<=Date.now()/1000)a="out"}}}catch(e){a="out"}document.documentElement.setAttribute("data-auth",a)})()`;

export function isSignedIn(): boolean {
  const token = getCookie("token") as string | undefined;
  return !!token && !isExpired(parseJwt(token));
}

const noop = () => () => {};

/**
 * "pending" on the server and while the page hydrates (the HTML holds both states then, and
 * CSS shows the right one), "in" or "out" once it runs in the browser. Re-reads the cookie on
 * every route change, so signing in or out shows up on the next page.
 */
export function useAuth(): "pending" | "in" | "out" {
  usePathname();
  return useSyncExternalStore(noop, () => (isSignedIn() ? "in" : "out"), () => "pending" as const);
}

/** Keeps <html data-auth> right after client-side navigation (signing in or out without a reload). */
export function AuthSync() {
  const auth = useAuth();
  useEffect(() => {
    if (auth !== "pending") document.documentElement.setAttribute("data-auth", auth);
  }, [auth]);
  return null;
}

/**
 * Renders `signedIn` or `signedOut`. In the server HTML and during hydration both are there and
 * CSS picks one, so the first paint is already right. After that only the matching one stays.
 * `pendingIn` replaces `signedIn` in the server HTML: a skeleton the same size as the signed-in
 * content, for parts that load account data. The wrappers use `display: contents`, so they
 * don't change the layout.
 */
export function AuthSwitch({
  signedIn = null,
  signedOut = null,
  pendingIn,
}: {
  signedIn?: React.ReactNode;
  signedOut?: React.ReactNode;
  pendingIn?: React.ReactNode;
}) {
  const auth = useAuth();
  return (
    <>
      <div className="auth-in contents">{auth === "pending" ? (pendingIn ?? signedIn) : auth === "in" ? signedIn : null}</div>
      <div className="auth-out contents">{auth !== "in" ? signedOut : null}</div>
    </>
  );
}

export function SignedIn({ children, pending }: { children: React.ReactNode; pending?: React.ReactNode }) {
  return <AuthSwitch signedIn={children} pendingIn={pending} />;
}

export function SignedOut({ children }: { children: React.ReactNode }) {
  return <AuthSwitch signedOut={children} />;
}
