"use client";
import { useState } from "react";
import { usernameRegex, emailRegex } from "../components/regexHandlers";
import { register } from "@/app/lib/api";
import { AuthShell, AuthLink, Field, Or } from "@/app/components/ds/Auth";
import { GoogleSignIn } from "@/app/components/ds/GoogleSignIn";
import { TurnstileBox, useTurnstile } from "@/app/components/ds/Turnstile";
import { Button } from "@/app/components/ds/Button";
var crypto = require("crypto");
import { toast } from "@/app/components/ds/Toast";
import { useRouter } from "next/navigation";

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
      toast.error({ title: "Please fill all the fields" });
      return;
    } else if (!usernameRegex(username)) {
      toast.error({ title: "Usernames need at least 3 characters" });
      return;
    } else if (!emailRegex(email)) {
      toast.error({ title: "Please enter a valid email" });
      return;
    } else if (password.length < 8) {
      // The server only ever sees a hash of the password, so its own length check can't
      // catch a short one: this is the only place that can.
      toast.error({ title: "Passwords need at least 8 characters" });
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
      toast.error({ title: "The security check didn't finish. Try again." });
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
      toast.success({ title: "Account created. Sign in to start." });
      router.push("/login");
    } else if (results?.status === 409) {
      toast.error({ title: "That username or email is already taken" });
    } else if (results?.status === 429) {
      toast.error({ title: "Too many tries. Wait a minute and try again." });
    } else if (results?.status === 403 || results?.status === 503) {
      toast.error({ title: "The security check didn't go through. Try again." });
    } else {
      toast.error({ title: "Something went wrong on our side. Try again." });
    }
  }

  return (
    <AuthShell
      title="Create your account"
      sub="You start with ₹2.5 lakh of practice money to trade NSE stocks."
      footer={<>Already have an account? <AuthLink href="/login">Sign in</AuthLink></>}
    >
      <GoogleSignIn context="signup" label="Continue with Google" />
      <Or />
      <form onSubmit={handleFormSubmit} className="space-y-5">
        <Field id="username" label="Username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
        <Field id="email" label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field id="password" label="Password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <TurnstileBox boxRef={turnstile.ref} />
        <Button type="submit" size="lg" className="w-full !mt-8" disabled={loading}>
          {loading ? "Creating your account…" : "Create account"}
        </Button>
      </form>
    </AuthShell>
  );
}
