"use client";
import { usernameRegex } from "../components/regexHandlers";
import { useState, useEffect, Suspense } from "react";
import { googleAuthURL, login } from "@/app/lib/api";
import { cookieOptions } from "@/app/lib/session";
import { AuthShell, AuthLink, Field, GoogleButton, Or } from "@/app/components/ds/Auth";
import { Button } from "@/app/components/ds/Button";
import { useRouter, useSearchParams } from "next/navigation";
var crypto = require("crypto");
import { setCookie } from "cookies-next";
import Loading from "../components/Loading";
import { toast } from "@/app/components/ds/Toast";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  // Check for OAuth errors in URL params
  useEffect(() => {
    const error = searchParams?.get("error");
    if (error) {
      toast.error({ title: "OAuth authentication failed. Please try again." });
      // Clean up URL
      router.replace("/login");
    }
  }, [searchParams, router]);
  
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
      toast.error({ title: "Please fill all the fields" });
      return;
    } else if (!usernameRegex(username)) {
      toast.error({ title: "Enter a valid username!" });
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
      toast.success({ title: "Signed in" });
      setCookie("token", results.data.token, cookieOptions(results.data.token));
      router.push("/dashboard");
    } else if (results?.status === 401) {
      toast.error({ title: "That username and password don't match" });
    } else if (results?.status === 429) {
      toast.error({ title: "Too many tries. Wait a minute and try again." });
    } else {
      toast.error({ title: "Something went wrong. Please try again later." });
    }
  }

  return (
    <AuthShell
      title="Sign in to Foursight"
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
