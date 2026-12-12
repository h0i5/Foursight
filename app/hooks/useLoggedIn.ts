"use client";
import { getCookie } from "cookies-next";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

const noop = () => () => {};
const hasToken = () => !!getCookie("token");

/**
 * True when a session cookie is present. False on the server and during hydration.
 * Reading the pathname re-renders on every route change, which re-reads the cookie,
 * so signing in or out shows up on the next navigation.
 */
export function useLoggedIn() {
  usePathname();
  return useSyncExternalStore(noop, hasToken, () => false);
}
