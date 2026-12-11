"use client";
import { useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * False on the server and during hydration, true once the page runs in the browser.
 * For UI that depends on browser-only state (cookies, the theme), so the first client
 * render matches the server's HTML. Same result as setting state in a mount effect,
 * without the extra effect-driven render React's lint warns about.
 */
export function useMounted() {
  return useSyncExternalStore(noop, () => true, () => false);
}
