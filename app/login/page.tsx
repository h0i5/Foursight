"use client";
import { usernameRegex } from "../components/regexHandlers";
import { useState, useEffect, Suspense } from "react";
import { googleAuthURL, login } from "@/app/lib/api";
import { AuthShell, AuthLink, Field, GoogleButton, Or } from "@/app/components/ds/Auth";
import { Button } from "@/app/components/ds/Button";
import { useRouter, useSearchParams } from "next/navigation";
var crypto = require("crypto");
import { setCookie } from "cookies-next";
import Loading from "../components/Loading";
import { sileo } from "sileo";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  // Check for OAuth errors in URL params
  useEffect(() => {
    const error = searchParams?.get("error");
    if (error) {
      sileo.error({ title: "OAuth authentication failed. Please try again." });
      // Clean up URL
      router.replace("/login");
    }
  }, [searchParams, router]);
  
  function parseJwt(token: string) {
    if (!token) {
      return;
    }
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace("-", "+").replace("_", "/");
    return JSON.parse(window.atob(base64));
  }
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  function handleGoogleLogin() {
    // Redirect to backend OAuth endpoint
    window.location.href = googleAuthURL();
  }

  async function loginHandler(e: React.FormEvent) {
    e.preventDefault();
    let hashedPassword = crypto
      .createHash("sha256")
      .update(password)
      .digest("hex");

    if (username === "" || password === "") {
      sileo.error({ title: "Please fill all the fields" });
      return;
    } else if (!usernameRegex(username)) {
      sileo.error({ title: "Enter a valid username!" });
      return;
    }
    let results;
    setLoading(true);
    try {
      results = await login(username, hashedPassword);
    } catch (err: any) {
      results = err.response;
    }
    setLoading(false);
    if (results?.status === 200) {
      sileo.success({ title: "Signed in" });
      setCookie("token", results.data.token, {
        expires: new Date(parseJwt(results.data.token).exp * 1000),
      });
      router.push("/dashboard");
    } else if (results?.status === 401) {
      sileo.error({ title: "That username and password don't match" });
    } else {
      sileo.error({ title: "Something went wrong. Please try again later." });
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      sub="Sign in to pick up where you left off."
      footer={<>New to Foursight? <AuthLink href="/signup">Create an account</AuthLink></>}
    >
      <GoogleButton onClick={handleGoogleLogin} label="Continue with Google" />
      <Or />
      <form onSubmit={loginHandler} className="space-y-5">
        <Field id="username" label="Username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
        <Field id="password" label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <Button type="submit" size="lg" className="w-full !mt-8" disabled={loading}>
          {loading ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<Loading />}>
      <LoginContent />
    </Suspense>
  );
}
