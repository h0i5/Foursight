import { getCookie } from "cookies-next";

/** Decode a JWT's payload (no verification; the server does that). */
export function parseJwt(token: string | undefined): any {
  if (!token) return undefined;
  try {
    const b64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(b64));
  } catch {
    return undefined;
  }
}

export function username(): string {
  return parseJwt(getCookie("token") as string | undefined)?.username ?? "";
}
