"use client";
import Link from "next/link";
import { useState } from "react";
import { usernameRegex, emailRegex } from "../components/regexHandlers";
import { register } from "@/app/lib/api";
import { AuthShell, AuthLink, Field, Or } from "@/app/components/ds/Auth";
import { GoogleSignIn } from "@/app/components/ds/GoogleSignIn";
import { TurnstileBox, useTurnstile } from "@/app/components/ds/Turnstile";
import { Button } from "@/app/components/ds/Button";
var crypto = require("crypto");
import { ActionLabel } from "@/app/components/ds/ActionLabel";
import { toast } from "@/app/components/ds/Toast";
import { useRouter } from "next/navigation";
import { track } from "@/app/lib/analytics";

const quiet = "whitespace-nowrap text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground";

export default function SignUpPage() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const turnstile = useTurnstile("signup");
  const router = useRouter();

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (username === "" || email === "" || password === "") {
      toast.error({ title: "Fill in every field" });
      track("sign-up-failed", { reason: "missing-field" });
      return;
    } else if (!usernameRegex(username)) {
      toast.error({ title: "Username too short", description: "Use at least 3 characters" });
      return;
    } else if (!emailRegex(email)) {
      toast.error({ title: "Check the email address" });
      return;
    } else if (password.length < 8) {
      // The server only ever sees a hash of the password, so its own length check can't
      // catch a short one: this is the only place that can.
      toast.error({ title: "Password too short", description: "Use at least 8 characters" });
      return;
    }
    var hashedPassword = crypto
      .createHash("sha256")
      .update(password)
      .digest("hex");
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
      results = await register({
        username: username,
        email: email,
        password: hashedPassword,
        ...(turnstileToken ? { turnstileToken } : {}),
      });
    } catch (err: any) {
      results = err.response;
    }
    setLoading(false);
    turnstile.reset();
    if (results?.status === 200) {
      track("sign-up", { method: "password" });
      toast.success({ title: "Account created", description: "Sign in to start trading" });
      router.push("/login");
    } else if (results?.status === 409) {
      track("sign-up-failed", { reason: "taken" });
      toast.error({ title: "Already taken", description: "That username or email has an account" });
    } else if (results?.status === 429) {
      track("sign-up-failed", { reason: "rate-limit" });
      toast.error({ title: "Too many tries", description: "Wait a minute, then try again" });
    } else if (results?.status === 403 || results?.status === 503) {
      track("sign-up-failed", { reason: "security-check" });
      toast.error({ title: "Security check failed", description: "Try again in a moment" });
    } else {
      track("sign-up-failed", { reason: "error" });
      toast.error({ title: "Something went wrong", description: "Try again in a moment" });
    }
  }

  return (
    <AuthShell
      title="Create your account"
      sub="Start with ₹2.5 lakh of practice money."
      footer={<>Already have an account? <AuthLink href="/login">Sign in</AuthLink></>}
    >
      <GoogleSignIn context="signup" label="Continue with Google" />
      <Or />
      <form onSubmit={handleFormSubmit} className="space-y-5">
        <Field id="username" label="Username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
        <Field id="email" label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field id="password" label="Password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <TurnstileBox boxRef={turnstile.ref} />
        <Button type="submit" size="lg" className="w-full !mt-8" aria-busy={loading || undefined} data-acting={loading || undefined}>
          <ActionLabel phase={loading ? "busy" : "idle"}>Create account</ActionLabel>
        </Button>
      </form>
      <p className="mt-5 text-balance text-center text-[13px] text-muted-foreground">
        By continuing, you agree to the{" "}
        <Link href="/terms" className={quiet}>
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className={quiet}>
          Privacy Policy
        </Link>
        .
      </p>
    </AuthShell>
  );
}
