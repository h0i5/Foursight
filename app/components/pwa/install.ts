import { track } from "@/app/lib/analytics";
/**
 * Keeps the browser's install offer (Chrome and Edge's beforeinstallprompt) until the
 * visitor asks to install, and says whether Foursight is already open as an installed app.
 */
export type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/** localStorage key: how many browser sessions have opened the site. */
export const VISITS = "fs_visits";

/** Counts this visit once per browser session. The install card waits for the second. */
export function countVisit() {
  try {
    if (sessionStorage.getItem(VISITS)) return;
    sessionStorage.setItem(VISITS, "1");
    localStorage.setItem(VISITS, String(Number(localStorage.getItem(VISITS) ?? 0) + 1));
  } catch {}
}

let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

export function captureInstallPrompt() {
  window.addEventListener("beforeinstallprompt", (e) => {
    // Our own quiet card offers it instead of Chrome's bar at the bottom of the screen.
    e.preventDefault();
    deferred = e as InstallEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    track("app-installed");
    try {
      localStorage.setItem("fs_installed", "1");
    } catch {}
    notify();
  });
}

export const installOffer = () => deferred;

export function onInstallChange(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Shows the browser's own install dialog. True when the visitor installed. */
export async function promptInstall(): Promise<boolean> {
  const e = deferred;
  if (!e) return false;
  deferred = null;
  await e.prompt();
  const { outcome } = await e.userChoice;
  notify();
  return outcome === "accepted";
}

export function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** iPhone and iPad, where installing is done by hand from the Share menu. */
export function isIOS(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}
