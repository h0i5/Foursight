"use client";
import { AuthSwitch } from "@/app/components/auth/AuthState";
import { Empty } from "./Empty";

/**
 * Shows a sign-in prompt in place of pages that need an account. Both are in the server HTML
 * and CSS shows the right one before the first paint (see AuthState), so a signed-in visitor
 * sees the page's own skeleton straight away, never a blank screen or the prompt.
 */
export function RequireLogin({ children }: { children: React.ReactNode }) {
  return (
    <AuthSwitch
      signedIn={children}
      signedOut={
        <div className="px-4 pt-16">
          <Empty title="Sign in to see this" body="Your portfolio, orders and watchlist live in your account." action="Sign in" href="/login" />
        </div>
      }
    />
  );
}
