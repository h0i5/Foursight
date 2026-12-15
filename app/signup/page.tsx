"use client";
import { useState } from "react";
import { AuthShell, AuthLink, Field, Or } from "@/app/components/ds/Auth";
import { Agree, ChooseStep, CodeStep, EmailField, UsernameStep, stepHeading, useCodeFlow } from "@/app/components/ds/EmailCode";
import { GoogleSignIn } from "@/app/components/ds/GoogleSignIn";
import { TurnstileBox, useTurnstile } from "@/app/components/ds/Turnstile";
import { Button } from "@/app/components/ds/Button";
import { ActionLabel } from "@/app/components/ds/ActionLabel";
import { toast } from "@/app/components/ds/Toast";
import { track } from "@/app/lib/analytics";

/**
 * Sign-up: a username and an email, then the code we email. The right code makes the account
 * and signs in; no password at sign-up (one can be added in Settings). An email that already
 * has an account signs in to it instead.
 */
export default function SignUpPage() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const turnstile = useTurnstile("email-code");
  const flow = useCodeFlow("signup", turnstile);

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    const name = username.trim();
    if (name === "" || email.trim() === "") {
      toast.error({ title: "Fill in both fields" });
      track("sign-up-failed", { reason: "missing-field" });
      return;
    } else if (!/^[a-zA-Z0-9._-]{3,32}$/.test(name)) {
      toast.error({ title: "Check your username", description: "3 to 32 letters, numbers, dots, dashes or underscores" });
      return;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast.error({ title: "Check the email address" });
      return;
    }
    await flow.send(email, name);
  }

  const later = stepHeading(flow);

  return (
    <AuthShell
      title={later?.title ?? "Create your account"}
      sub={later?.sub ?? "Start with ₹2.5 lakh of practice money."}
      footer={
        <>
          Already have an account? <AuthLink href="/login">Sign in</AuthLink>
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
        <GoogleSignIn key="google" context="signup" label="Continue with Google" />
      )}
      {flow.step === "start" && <Or key="or" />}
      {flow.step === "start" && (
        <form key="form" onSubmit={handleFormSubmit} className="space-y-5">
          <Field id="username" label="Username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} />
          <EmailField value={email} onChange={setEmail} flow={flow} />
          <Button type="submit" size="lg" className="w-full !mt-8" aria-busy={flow.sending || undefined} data-acting={flow.sending || undefined}>
            <ActionLabel phase={flow.sending ? "busy" : "idle"}>Email me a code</ActionLabel>
          </Button>
          <Agree />
        </form>
      )}
      <TurnstileBox key="turnstile" turnstile={turnstile} />
    </AuthShell>
  );
}
