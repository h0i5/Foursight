"use client";
import { useState, useEffect, Suspense } from "react";
import { login } from "@/app/lib/api";
import { parseJwt, saveSession } from "@/app/lib/session";
import { AuthShell, AuthLink, Field, Or } from "@/app/components/ds/Auth";
import { ChooseStep, CodeStep, EmailField, UsernameStep, stepHeading, useCodeFlow } from "@/app/components/ds/EmailCode";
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
          ? { title: "Google sign-in is down", description: "Use your email for now" }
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
  // Email first: a code by default, a password if they'd rather.
  const [mode, setMode] = useState<"code" | "password">("code");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const turnstile = useTurnstile(mode === "password" ? "login" : "email-code");
  const flow = useCodeFlow("signin", turnstile);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast.error({ title: "Check the email address" });
      return;
    }
    await flow.send(email);
  }

  async function loginHandler(e: React.FormEvent) {
    e.preventDefault();
    const name = username.trim();
    if (name === "" || password === "") {
      toast.error({ title: "Fill in both fields" });
      return;
    } else if (name.includes("@") ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(name) : !/^[a-zA-Z0-9._-]{3,}$/.test(name)) {
      toast.error({ title: "Check your username or email" });
      return;
    }
    let hashedPassword = crypto.createHash("sha256").update(password).digest("hex");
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
      results = await login(name, hashedPassword, turnstileToken);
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
        username: String(claims?.username ?? name),
        email: typeof claims?.email === "string" ? claims.email : null,
      });
      track("sign-in", { method: "password" });
      router.push(takeAfterSignIn());
    } else if (results?.status === 401) {
      track("sign-in-failed", { method: "password", reason: "wrong-password" });
      toast.error({ title: "Wrong username or password", description: "Or sign in with an email code" });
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

  const switchMode = (to: "code" | "password") => {
    // Carry what they typed across: an email typed for a code works as the password sign-in name too.
    if (to === "password" && !username && email) setUsername(email);
    if (to === "code" && !email && username.includes("@")) setEmail(username);
    flow.clearSuggestion();
    setMode(to);
  };

  const later = stepHeading(flow);
  // The bot check stays mounted (same key) through every step, so a new code can be asked for.
  const check = <TurnstileBox key="turnstile" turnstile={turnstile} />;

  return (
    <>
      <Suspense fallback={null}>
        <OAuthError />
      </Suspense>
      <AuthShell
        title={later?.title ?? "Sign in to Foursight"}
        sub={later?.sub}
        footer={
          <>
            New to Foursight? <AuthLink href="/signup">Create an account</AuthLink>
          </>
        }
      >
        {flow.step === "code" ? (
          <CodeStep key={`code-${flow.sent?.challenge}`} flow={flow} />
        ) : flow.step === "choose" ? (
          <ChooseStep key="choose" flow={flow} />
        ) : flow.step === "username" ? (
          <UsernameStep key="username" flow={flow} />
        ) : (
          <GoogleSignIn key="google" context="signin" label="Continue with Google" />
        )}
        {flow.step === "start" && <Or key="or" />}
        {flow.step === "start" &&
          (mode === "code" ? (
            <form key="code-form" onSubmit={sendCode} className="space-y-5">
              <EmailField value={email} onChange={setEmail} flow={flow} />
              <Button type="submit" size="lg" className="w-full !mt-8" aria-busy={flow.sending || undefined} data-acting={flow.sending || undefined}>
                <ActionLabel phase={flow.sending ? "busy" : "idle"}>Email me a code</ActionLabel>
              </Button>
              <button type="button" className="hit mx-auto block text-sm text-muted-foreground hover:text-foreground" onClick={() => switchMode("password")}>
                Use a password instead
              </button>
            </form>
          ) : (
            <form key="password-form" onSubmit={loginHandler} className="space-y-5">
              <Field id="username" label="Username or email" autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} />
              <Field id="password" label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              <Button type="submit" size="lg" className="w-full !mt-8" aria-busy={loading || undefined} data-acting={loading || signedIn || undefined}>
                <ActionLabel phase={signedIn ? "done" : loading ? "busy" : "idle"}>Sign in</ActionLabel>
              </Button>
              <button type="button" className="hit mx-auto block text-sm text-muted-foreground hover:text-foreground" onClick={() => switchMode("code")}>
                Email me a code instead
              </button>
            </form>
          ))}
        {check}
      </AuthShell>
    </>
  );
}
