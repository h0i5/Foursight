"use client";
import { useCallback, useEffect, useRef } from "react";
import { useTheme } from "next-themes";

/**
 * Cloudflare Turnstile, Cloudflare's bot check, on the sign-in and sign-up forms.
 *
 * The site key is public (every visitor gets it), so it lives here; NEXT_PUBLIC_TURNSTILE_SITE_KEY
 * overrides it. The server refuses password sign-in and sign-up without a token once
 * TURNSTILE_SECRET is set on the Worker.
 *
 * The widget runs in the background ("interaction-only"): most people never see it, and a
 * checkbox shows only when Cloudflare wants a click. Tokens are single-use, so the form
 * calls reset() after every attempt.
 */
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "0x4AAAAAAGr_dzMU_9x7oQDf";

type Turnstile = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<Turnstile> | null = null;

function loadTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile missing")));
    s.onerror = () => {
      loading = null;
      reject(new Error("turnstile failed to load"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

export function useTurnstile(action: "login" | "signup") {
  const { resolvedTheme } = useTheme();
  const box = useRef<HTMLDivElement | null>(null);
  const widget = useRef<string | null>(null);
  const token = useRef<string | null>(null);
  const waiting = useRef<((t: string | null) => void)[]>([]);

  const settle = (t: string | null) => {
    token.current = t;
    const w = waiting.current;
    waiting.current = [];
    w.forEach((resolve) => resolve(t));
  };

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !box.current) return;
    let cancelled = false;
    const el = box.current;
    loadTurnstile()
      .then((ts) => {
        if (cancelled) return;
        widget.current = ts.render(el, {
          sitekey: TURNSTILE_SITE_KEY,
          action,
          theme: resolvedTheme === "light" ? "light" : "dark",
          appearance: "interaction-only",
          "refresh-expired": "auto",
          callback: (t: string) => settle(t),
          "expired-callback": () => (token.current = null),
          "error-callback": () => {
            settle(null);
            return true;
          },
        });
      })
      .catch(() => settle(null));
    return () => {
      cancelled = true;
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
      token.current = null;
    };
  }, [action, resolvedTheme]);

  /** The current token, waiting up to 15 seconds for the check to finish. Undefined when Turnstile is off. */
  const getToken = useCallback(async (): Promise<string | undefined | null> => {
    if (!TURNSTILE_SITE_KEY) return undefined;
    if (token.current) return token.current;
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve(null), 15_000);
      waiting.current.push((t) => {
        clearTimeout(timer);
        resolve(t);
      });
    });
  }, []);

  /** Tokens are single-use: get a fresh one after each attempt. */
  const reset = useCallback(() => {
    token.current = null;
    if (widget.current && window.turnstile) window.turnstile.reset(widget.current);
  }, []);

  return { ref: box, getToken, reset };
}

/** Where the checkbox appears, when Cloudflare asks for one. Renders nothing while Turnstile is off. */
export function TurnstileBox({ boxRef }: { boxRef: React.RefObject<HTMLDivElement | null> }) {
  if (!TURNSTILE_SITE_KEY) return null;
  return <div ref={boxRef} className="flex justify-center empty:hidden" />;
}
