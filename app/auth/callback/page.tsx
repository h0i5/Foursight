"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { saveSession } from "@/app/lib/api";
import Loading from "@/app/components/Loading";
import { Suspense } from "react";

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const token = searchParams.get("token");
    const error = searchParams.get("error");

    // replace, not push: the token is in this page's address, so keep it out of history.
    if (error) {
      router.replace(`/login?error=${encodeURIComponent(error)}`);
      return;
    }
    // The username, client id and email come from the token's own claims.
    if (token && saveSession(token)) {
      router.replace("/dashboard");
    } else {
      router.replace("/login?error=oauth_failed");
    }
  }, [searchParams, router]);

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
