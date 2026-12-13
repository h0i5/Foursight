/**
 * Umami Cloud analytics: page views and a few product events, cookieless.
 *
 * Off until UMAMI_WEBSITE_ID is set. The ID is public (it ships in every page), so it lives
 * here rather than in a secret store. Only the live site counts: previews, localhost and the
 * load check never send anything (UMAMI_DOMAINS).
 *
 * Events carry no personal data: no emails, handles, names, symbols or amounts.
 */
export const UMAMI_WEBSITE_ID = "925d0b09-9e46-4843-a1bb-d4f9af1120ad";
export const UMAMI_SRC = "https://cloud.umami.is/script.js";
export const UMAMI_DOMAINS = "foursight.harshiyer.in";

/** Pages whose page views are never sent: sign-in hand-off and app approval carry tokens. */
export const UNTRACKED_PATHS = ["/auth", "/connect", "/logout"];

export type EventName =
  | "sign-up"
  | "sign-in"
  | "order"
  | "first-order"
  | "watchlist-add"
  | "agent-connect-started"
  | "agent-connect-finished"
  | "filings-open"
  | "shareholding-open";

type EventData = Record<string, string | number | boolean>;

declare global {
  interface Window {
    umami?: { track: (name: string, data?: EventData) => unknown };
    __fsUmamiQueue?: [EventName, EventData | undefined][];
  }
}

/** Whether analytics is set up on this page (false when off, blocked or not loaded yet). */
export function analyticsOn(): boolean {
  return typeof window !== "undefined" && !!window.umami;
}

/** Sends one event. Before the script has loaded it waits in a queue; when analytics is off it does nothing. */
export function track(name: EventName, data?: EventData) {
  if (!UMAMI_WEBSITE_ID || typeof window === "undefined") return;
  try {
    if (window.umami) window.umami.track(name, data);
    else (window.__fsUmamiQueue ??= []).push([name, data]);
  } catch {}
}
