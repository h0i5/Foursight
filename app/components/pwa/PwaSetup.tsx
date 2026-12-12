"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { captureInstallPrompt, countVisit } from "./install";

const BAR = { dark: "#0a0b0d", light: "#ffffff" } as const;

/**
 * Once per page load: registers the service worker (public/sw.js), keeps the browser's
 * install offer for our own card, and colours the status bar and the installed app's
 * title bar to match the theme picked in the app, not just the phone's setting.
 */
export function PwaSetup() {
  const { resolvedTheme } = useTheme();
  const path = usePathname();

  useEffect(() => {
    captureInstallPrompt();
    countVisit();
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const register = () => navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);

  useEffect(() => {
    if (resolvedTheme !== "dark" && resolvedTheme !== "light") return;
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.setAttribute("content", BAR[resolvedTheme]);
    }
  }, [resolvedTheme, path]);

  return null;
}
