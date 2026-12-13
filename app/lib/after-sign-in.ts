/**
 * Where to go once someone signs in. Normally the dashboard; when they came to sign in from
 * an app's approval page (/connect), back there. Only that page can be remembered, so a link
 * can't use sign-in to send someone somewhere else.
 */
const KEY = "fs:after-sign-in";
const ALLOWED = /^\/connect\?request=[A-Za-z0-9._~%-]+$/;

export function rememberAfterSignIn(path: string) {
  try {
    if (ALLOWED.test(path)) sessionStorage.setItem(KEY, path);
  } catch {}
}

export function takeAfterSignIn(): string {
  try {
    const path = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    if (path && ALLOWED.test(path)) return path;
  } catch {}
  return "/dashboard";
}
