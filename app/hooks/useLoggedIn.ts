"use client";
import { useAuth } from "@/app/components/auth/AuthState";

/**
 * True once the page runs in the browser and a valid session cookie is present. False on the
 * server and during hydration. For anything visible on first paint, use <AuthSwitch>,
 * <SignedIn> or <SignedOut> instead, so the HTML is already right before the page loads.
 */
export function useLoggedIn() {
  return useAuth() === "in";
}
