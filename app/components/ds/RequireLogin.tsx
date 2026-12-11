"use client";
import { useEffect, useState } from "react";
import { getToken } from "@/app/lib/api";
import { Empty } from "./Empty";

/** Shows a sign-in prompt in place of pages that need an account. */
export function RequireLogin({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<"checking" | "in" | "out">("checking");
  useEffect(() => setState(getToken() ? "in" : "out"), []);
  if (state === "checking") return null;
  if (state === "out")
    return (
      <div className="px-4 pt-16">
        <Empty title="Sign in to see this" body="Your portfolio, orders and watchlist live in your account." action="Sign in" href="/login" />
      </div>
    );
  return <>{children}</>;
}
