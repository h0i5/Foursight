"use client";
import { usernameRegex } from "../components/regexHandlers";
import { useState, useEffect, Suspense } from "react";
import { login } from "@/app/lib/api";
import { parseJwt, saveSession } from "@/app/lib/session";
import { AuthShell, AuthLink, Field, Or } from "@/app/components/ds/Auth";
import { GoogleSignIn } from "@/app/components/ds/GoogleSignIn";
import { TurnstileBox, useTurnstile } from "@/app/components/ds/Turnstile";
import { Button } from "@/app/components/ds/Button";
import { useRouter, useSearchParams } from "next/navigation";
var crypto = require("crypto");
import { ActionLabel } from "@/app/components/ds/ActionLabel";
import { toast } from "@/app/components/ds/Toast";
import { takeAfterSignIn } from "@/app/lib/after-sign-in";
import { track } from "@/app/lib/analytics";

/**
 * Says why Google sign-in failed, from ?error= on the URL. It reads the URL, so it sits in its
 * own Suspense: the rest of the page is in the static HTML instead of waiting for React.
 */
function OAuthError() {
  const router = useRouter();
  const searchParams = useSearchParams();
  useEffect(() => {
    const error = searchParams?.get("error");
    if (error) {
      toast.error({
        ...(error === "oauth_unavailable"
          ? { title: "Google sign-in is down", description: "Use your password for now" }
          : { title: "Google sign-in didn't finish", description: "Try again in a moment" }),
      });
      // Clean up URL
      router.replace("/login");
    }
  }, [searchParams, router]);
  return null;
}

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const turnstile = useTurnstile("login");

  async function loginHandler(e: React.FormEvent) {
    e.preventDefault();
    let hashedPassword = crypto.createHash("sha256").update(password).digest("hex");

    if (username === "" || password === "") {
      toast.error({ title: "Fill in both fields" });
      return;
    } else if (!usernameRegex(username)) {
      toast.error({ title: "Check your username" });
      return;
    }
    let results;
    setLoading(true);
    const turnstileToken = await turnstile.getToken();
    if (turnstileToken === null) {
      toast.error({ title: "Security check didn't finish", description: "Try again in a moment" });
      setLoading(false);
      turnstile.reset();
      return;
    }
    try {
      results = await login(username, hashedPassword, turnstileToken);
    } catch (err: any) {
      results = err.response;
    }
    setLoading(false);
    turnstile.reset();
    if (results?.status === 200) {
      // The button's tick says it worked; the dashboard follows.
      setSignedIn(true);
      // All the session cookies, as Google sign-in sets them: the profile cache is keyed by
      // the client ID, and without it Settings and the menu couldn't show the account.
      const claims = parseJwt(results.data.token);
      saveSession({
        token: results.data.token,
        clientID: String(results.data.clientID ?? claims?.clientID ?? ""),
        username: String(claims?.username ?? username),
        email: typeof claims?.email === "string" ? claims.email : null,
      });
      track("sign-in", { method: "password" });
      router.push(takeAfterSignIn());
    } else if (results?.status === 401) {
      track("sign-in-failed", { method: "password", reason: "wrong-password" });
      toast.error({ title: "Wrong username or password" });
    } else if (results?.status === 429) {
      track("sign-in-failed", { method: "password", reason: "rate-limit" });
      toast.error({ title: "Too many tries", description: "Wait a minute, then try again" });
    } else if (results?.status === 403 || results?.status === 503) {
      track("sign-in-failed", { method: "password", reason: "security-check" });
      toast.error({ title: "Security check failed", description: "Try again in a moment" });
    } else {
      track("sign-in-failed", { method: "password", reason: "error" });
      toast.error({ title: "Something went wrong", description: "Try again in a moment" });
    }
  }

  return (
    <>
      <Suspense fallback={null}>
        <OAuthError />
      </Suspense>
      <AuthShell
        title="Sign in to Foursight"
        footer={
          <>
            New to Foursight? <AuthLink href="/signup">Create an account</AuthLink>
          </>
        }
      >
        <GoogleSignIn context="signin" label="Continue with Google" />
        <Or />
        <form onSubmit={loginHandler} className="space-y-5">
          <Field id="username" label="Username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
          <Field id="password" label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <TurnstileBox boxRef={turnstile.ref} />
          <Button type="submit" size="lg" className="w-full !mt-8" aria-busy={loading || undefined} data-acting={loading || signedIn || undefined}>
            <ActionLabel phase={signedIn ? "done" : loading ? "busy" : "idle"}>Sign in</ActionLabel>
          </Button>
        </form>
      </AuthShell>
    </>
  );
}
