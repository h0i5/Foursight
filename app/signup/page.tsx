"use client";
import { useState } from "react";
import { usernameRegex, emailRegex } from "../components/regexHandlers";
import { googleAuthURL, register } from "@/app/lib/api";
import { AuthShell, AuthLink, Field, GoogleButton, Or } from "@/app/components/ds/Auth";
import { Button } from "@/app/components/ds/Button";
var crypto = require("crypto");
import { sileo } from "sileo";
import { useRouter } from "next/navigation";

export default function SignUpPage() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  function handleGoogleLogin() {
    // Redirect to backend OAuth endpoint
    window.location.href = googleAuthURL();
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (username === "" || email === "" || password === "") {
      sileo.error({ title: "Please fill all the fields" });
      return;
    } else if (!usernameRegex(username)) {
      sileo.error({ title: "Usernames need at least 3 characters" });
      return;
    } else if (!emailRegex(email)) {
      sileo.error({ title: "Please enter a valid email" });
      return;
    } else if (password.length < 8) {
      // The server only ever sees a hash of the password, so its own length check can't
      // catch a short one: this is the only place that can.
      sileo.error({ title: "Passwords need at least 8 characters" });
      return;
    }
    var hashedPassword = crypto
      .createHash("sha256")
      .update(password)
      .digest("hex");
    let results;
    try {
      setLoading(true);
      results = await register({
        username: username,
        email: email,
        password: hashedPassword,
      });
      setLoading(false);
    } catch (err: any) {
      results = err.response;
      setLoading(false);
    }
    if (results?.status === 200) {
      sileo.success({ title: "Account created. Sign in to start." });
      router.push("/login");
    } else if (results?.status === 409) {
      sileo.error({ title: "That username or email is already taken" });
    } else if (results?.status === 429) {
      sileo.error({ title: "Too many tries. Wait a minute and try again." });
    } else {
      sileo.error({ title: "Something went wrong on our side. Try again." });
    }
  }

  return (
    <AuthShell
      title="Create your account"
      sub="You start with ₹2.5 lakh of practice money to trade NSE stocks."
      footer={<>Already have an account? <AuthLink href="/login">Sign in</AuthLink></>}
    >
      <GoogleButton onClick={handleGoogleLogin} label="Continue with Google" />
      <Or />
      <form onSubmit={handleFormSubmit} className="space-y-5">
        <Field id="username" label="Username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
        <Field id="email" label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field id="password" label="Password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <Button type="submit" size="lg" className="w-full !mt-8" disabled={loading}>
          {loading ? "Creating your account…" : "Create account"}
        </Button>
      </form>
    </AuthShell>
  );
}
