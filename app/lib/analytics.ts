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

/** Campaign links add ?r=<code>; the site counts it on the landing view, then hides it. */
export const CAMPAIGN_PARAM = "r";

/** Pages whose page views are never sent: sign-in hand-off and app approval carry tokens. */
export const UNTRACKED_PATHS = ["/auth", "/connect", "/logout"];

/** Every event, by area. docs/analytics.md lists each with its data and why it exists. */
export type EventName =
  // Getting people in
  | "cta-click"
  | "faq-open"
  | "sign-in-prompt"
  | "sign-up"
  | "sign-up-failed"
  | "sign-in"
  | "sign-in-failed"
  | "code-sent"
  | "code-resent"
  | "code-failed"
  // Trading
  | "trade-open"
  | "order"
  | "first-order"
  | "order-failed"
  | "order-cancel"
  | "watchlist-add"
  | "watchlist-remove"
  // Finding things
  | "search-pick"
  | "chart-range"
  | "chart-type"
  | "financials-open"
  | "filings-open"
  | "filing-click"
  | "filing-ask-ai"
  | "filings-error"
  | "shareholding-open"
  | "movers-cap"
  | "map-universe"
  | "map-sector-open"
  | "map-stock-open"
  | "leaderboard-period"
  | "portfolio-view"
  // Settings
  | "theme-change"
  | "profile-save"
  | "password-add"
  | "password-change"
  | "google-link"
  | "app-trades"
  | "app-disconnect"
  | "api-key-create"
  | "api-key-revoke"
  | "email-updates"
  // Agents
  | "agent-app-pick"
  | "agent-copy"
  | "agent-open-app"
  | "agent-connect-started"
  | "agent-connect-finished"
  // The installed app and errors
  | "install-click"
  | "app-installed"
  | "page-error";

type EventData = Record<string, string | number | boolean>;

declare global {
  interface Window {
    umami?: { track: (name: string, data?: EventData) => unknown; identify?: (data: EventData) => unknown };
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
