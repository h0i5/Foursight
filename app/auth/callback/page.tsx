"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { saveSession } from "@/app/lib/session";
import { Suspense } from "react";
import { StatusScreen } from "@/app/components/ds/StatusScreen";
import { takeAfterSignIn } from "@/app/lib/after-sign-in";
import { track } from "@/app/lib/analytics";

function AuthCallbackContent() {
  const router = useRouter();
  const ran = useRef(false);

  useEffect(() => {
    // Once only: clearing the address below would otherwise run this again with no token.
    if (ran.current) return;
    ran.current = true;
    // The server may send the sign-in in the fragment (#token=…), which never reaches a
    // server log or a Referer header, or in the query string as it used to. Read either.
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    const read = (k: string) => hash.get(k) ?? query.get(k);
    const token = read("token");
    const clientID = read("clientID");
    const username = read("username");
    const email = read("email");
    const error = read("error");
    const created = read("new") === "1";

    // Take the token out of the address bar and history straight away.
    window.history.replaceState(null, "", "/auth/callback");

    if (error) {
      track("sign-in-failed", { method: "google", reason: "refused" });
      router.replace(`/login?error=${encodeURIComponent(error)}`);
      return;
    }

    if (token && clientID && username) {
      saveSession({ token, clientID, username, email });
      track(created ? "sign-up" : "sign-in", { method: "google" });
      // replace, not push: Back shouldn't return to this page.
      router.replace(takeAfterSignIn());
    } else {
      track("sign-in-failed", { method: "google", reason: "error" });
      router.replace("/login?error=oauth_failed");
    }
  }, [router]);

  return <SigningIn />;
}

/** The same screen while the page loads and while it reads the sign-in, so nothing swaps. */
function SigningIn() {
  return <StatusScreen busy title="Signing you in" />;
}

export default function AuthCallback() {
  return (
    <Suspense fallback={<SigningIn />}>
      <AuthCallbackContent />
    </Suspense>
  );
}
