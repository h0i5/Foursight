"use client";

import Script from "next/script";
import { UMAMI_DOMAINS, UMAMI_SRC, UMAMI_WEBSITE_ID, UNTRACKED_PATHS } from "@/app/lib/analytics";

type Payload = { url?: string; referrer?: string; name?: string } & Record<string, unknown>;

/**
 * Runs before each send. Drops everything when the browser asks not to be tracked (Global
 * Privacy Control; Do Not Track is handled by the script), drops page views of pages that carry
 * tokens, and sends only the path and the referring site, never a query, fragment or full
 * referring address.
 */
function beforeSend(_type: string, payload: Payload): Payload | false {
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

/** Sends events that were tracked before the script had loaded. */
function flush() {
  const queue = window.__fsUmamiQueue ?? [];
  window.__fsUmamiQueue = [];
  for (const [name, data] of queue) window.umami?.track(name, data);
}

export function Umami() {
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
