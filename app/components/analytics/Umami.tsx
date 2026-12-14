"use client";

import Script from "next/script";
import { useEffect } from "react";
import { CAMPAIGN_PARAM, UMAMI_DOMAINS, UMAMI_SRC, UMAMI_WEBSITE_ID, UNTRACKED_PATHS } from "@/app/lib/analytics";

/** A campaign code is a short fixed tag like c1 (docs/analytics.md lists them); anything else is ignored. */
const CAMPAIGN_CODE = /^[a-z0-9]{1,12}$/;

/** The ?r= code on the page the visitor landed on, read before anything changes the address. */
const campaign: string | null = (() => {
  if (typeof window === "undefined") return null;
  const code = new URLSearchParams(location.search).get(CAMPAIGN_PARAM)?.toLowerCase();
  return code && CAMPAIGN_CODE.test(code) ? code : null;
})();

/** Whether the landing page view, which carries the code, is still to be sent. */
let campaignViewPending = !!campaign;

/**
 * Takes ?r= out of the address bar, keeping any other query and the hash, so it isn't seen or
 * copied into shared links. The landing page view still carries it, from `campaign` above, so
 * it doesn't matter whether this runs before or after Umami's first view. Umami ignores the
 * query when it watches for address changes, so this sends no second view.
 */
function hideCampaignParam() {
  const url = new URL(location.href);
  if (!url.searchParams.has(CAMPAIGN_PARAM)) return;
  url.searchParams.delete(CAMPAIGN_PARAM);
  // null state, as Next.js asks, so its router picks up the new address.
  window.history.replaceState(null, "", url.pathname + url.search + url.hash);
}

type Payload = { url?: string; referrer?: string; name?: string } & Record<string, unknown>;

/**
 * Runs before each send. Drops everything when the browser asks not to be tracked (Global
 * Privacy Control; Do Not Track is handled by the script), drops page views of pages that carry
 * tokens, and sends only the path and the referring site, never a query, fragment or full
 * referring address. The one exception is the landing page view of a campaign link, which keeps
 * its ?r= code.
 */
function beforeSend(type: string, payload: Payload): Payload | false {
  if ((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return false;
  const path = (() => {
    try {
      return new URL(payload.url ?? "/", location.origin).pathname;
    } catch {
      return "/";
    }
  })();
  if (!payload.name && UNTRACKED_PATHS.some((p) => path === p || path.startsWith(`${p}/`))) return false;
  payload.url = path;
  if (type !== "identify" && !payload.name && campaignViewPending) {
    payload.url = `${path}?${CAMPAIGN_PARAM}=${campaign}`;
    campaignViewPending = false;
  }
  if (payload.referrer) {
    try {
      payload.referrer = new URL(payload.referrer).origin;
    } catch {
      payload.referrer = "";
    }
  }
  return payload;
}

// The script looks this up by name when it starts, so it has to exist before the script loads.
if (typeof window !== "undefined" && UMAMI_WEBSITE_ID) {
  (window as unknown as Record<string, unknown>).__fsUmamiBeforeSend = beforeSend;
}

/**
 * Tags the visit with its campaign code, so every report (sign-ups, orders) can be filtered by
 * it, and sends events that were tracked before the script had loaded.
 */
function flush() {
  if (campaign) window.umami?.identify?.({ campaign });
  const queue = window.__fsUmamiQueue ?? [];
  window.__fsUmamiQueue = [];
  for (const [name, data] of queue) window.umami?.track(name, data);
}

export function Umami() {
  useEffect(() => {
    // Next.js starts following history changes in an effect of its own that runs after this
    // one, so wait a tick or its router would keep the old address.
    const t = setTimeout(hideCampaignParam, 0);
    return () => clearTimeout(t);
  }, []);

  if (!UMAMI_WEBSITE_ID) return null;
  return (
    <Script
      src={UMAMI_SRC}
      strategy="afterInteractive"
      data-website-id={UMAMI_WEBSITE_ID}
      data-domains={UMAMI_DOMAINS}
      data-do-not-track="true"
      data-exclude-search="true"
      data-exclude-hash="true"
      data-before-send="__fsUmamiBeforeSend"
      onReady={flush}
    />
  );
}
