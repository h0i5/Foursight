"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { setCookie } from "cookies-next";
import { cookieOptions } from "@/app/lib/session";
import Loading from "@/app/components/Loading";
import { Suspense } from "react";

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

    // Take the token out of the address bar and history straight away.
    window.history.replaceState(null, "", "/auth/callback");

    if (error) {
      router.replace(`/login?error=${encodeURIComponent(error)}`);
      return;
    }

    if (token && clientID && username) {
      const opts = cookieOptions(token);
      setCookie("token", token, opts);
      setCookie("clientID", clientID, opts);
      setCookie("username", username, opts);
      if (email) setCookie("email", email, opts);
      // replace, not push: Back shouldn't return to this page.
      router.replace("/dashboard");
    } else {
      router.replace("/login?error=oauth_failed");
    }
  }, [router]);

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <div className="flex-grow flex items-center justify-center">
        <div className="text-center">
          <Loading />
          <p className="mt-4 text-sm font-mono text-foreground/60">Completing sign in...</p>
        </div>
      </div>
    </div>
  );
}

export default function AuthCallback() {
  return (
    <Suspense fallback={
      <div className="flex flex-col min-h-screen bg-background">
        <div className="flex-grow flex items-center justify-center">
          <div className="text-center">
            <Loading />
            <p className="mt-4 text-sm font-mono text-foreground/60">Loading...</p>
          </div>
        </div>
      </div>
    }>
      <AuthCallbackContent />
    </Suspense>
  );
}
