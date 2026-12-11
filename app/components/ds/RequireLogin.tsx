"use client";
import { useSyncExternalStore } from "react";
import { getToken } from "@/app/lib/api";
import { Empty } from "./Empty";

const noop = () => () => {};
const signedIn = () => (getToken() ? "in" : "out");

/** Shows a sign-in prompt in place of pages that need an account. */
export function RequireLogin({ children }: { children: React.ReactNode }) {
  // "checking" on the server and during hydration, so the server HTML stays empty.
  const state = useSyncExternalStore(noop, signedIn, () => "checking" as const);
  if (state === "checking") return null;
  if (state === "out")
    return (
      <div className="px-4 pt-16">
        <Empty title="Sign in to see this" body="Your portfolio, orders and watchlist live in your account." action="Sign in" href="/login" />
      </div>
    );
  return <>{children}</>;
}
