"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  chooseCodeAccount,
  codeError,
  finishCodeSignUp,
  startEmailCode,
  verifyEmailCode,
  type CodeAccount,
  type CodePurpose,
  type CodeResult,
  type CodeSent,
  type SignedIn,
} from "@/app/lib/api";
import { saveSession } from "@/app/lib/session";
import { takeAfterSignIn } from "@/app/lib/after-sign-in";
import { track } from "@/app/lib/analytics";
import { haptic } from "@/app/lib/haptics";
import { cn } from "@/app/lib/utils";
import { Button } from "./Button";
import { ActionLabel } from "./ActionLabel";
import { Field } from "./Auth";
import { toast } from "./Toast";
import type { useTurnstile } from "./Turnstile";

/*
 * Signing in and signing up with a six-digit code sent by email.
 *
 * useCodeFlow holds the steps: the page's own form asks for the email (and, on sign-up, the
 * username), then CodeStep takes the code. A right code signs in, or leads to ChooseStep when
 * the email has more than one account, or to UsernameStep when it has none yet.
 */

export const CODE_LENGTH = 6;

type Step = "start" | "code" | "choose" | "username";

/** The six boxes. One real input underneath, so paste and the phone's code autofill just work. */
export function CodeInput({
  value,
  onChange,
  onComplete,
  disabled,
  invalid,
  autoFocus,
  id = "code",
}: {
  value: string;
  onChange: (v: string) => void;
  onComplete?: (v: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  autoFocus?: boolean;
  id?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  const active = Math.min(value.length, CODE_LENGTH - 1);
  return (
    <div className={cn("relative", disabled && "opacity-50")}>
      <input
        ref={ref}
        id={id}
        name={id}
        value={value}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={CODE_LENGTH}
        aria-label="Six-digit code"
        aria-invalid={invalid || undefined}
        autoFocus={autoFocus}
        disabled={disabled}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          const v = e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH);
          onChange(v);
          if (v.length === CODE_LENGTH) onComplete?.(v);
        }}
        // Text and caret are see-through: the boxes below draw them.
        className="absolute inset-0 z-10 w-full h-full bg-transparent text-transparent caret-transparent outline-none selection:bg-transparent"
      />
      <div aria-hidden className="grid grid-cols-6 gap-2">
        {Array.from({ length: CODE_LENGTH }, (_, i) => {
          const here = focused && !disabled && i === active && value.length < CODE_LENGTH;
          return (
            <div
              key={i}
              className={cn(
                "h-14 rounded-2xl bg-muted grid place-items-center font-display text-2xl font-semibold tabular-nums transition",
                here && "bg-background ring-2 ring-brand/40",
                invalid && "ring-2 ring-negative/40"
              )}
            >
              {value[i] ?? (here ? <span className="h-6 w-px bg-foreground animate-pulse" /> : null)}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Saves the session and goes on, as password and Google sign-in do. */
function useSignedIn() {
  const router = useRouter();
  return useCallback(
    (s: SignedIn, purpose: CodePurpose) => {
      saveSession({ token: s.token, clientID: String(s.clientID), username: s.username, email: s.email || null });
      track(s.newAccount ? "sign-up" : "sign-in", { method: "email-code" });
      if (purpose === "signup" && s.existing) toast.success({ title: "You already had an account", description: "We signed you in to it" });
      router.push(takeAfterSignIn());
    },
    [router]
  );
}

export function useCodeFlow(purpose: CodePurpose, turnstile: ReturnType<typeof useTurnstile>) {
  const signedIn = useSignedIn();
  const [step, setStep] = useState<Step>("start");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState<string | undefined>();
  const [sent, setSent] = useState<CodeSent & { at: number }>();
  const [sending, setSending] = useState(false);
  const [suggestion, setSuggestion] = useState<string>();
  const [ticket, setTicket] = useState("");
  const [accounts, setAccounts] = useState<CodeAccount[]>([]);
  const [done, setDone] = useState(false);

  /** Sends a code. True when it went; a refusal is shown here (a toast, or the typo line). */
  const send = useCallback(
    async (to: string, name?: string, again = false): Promise<boolean> => {
      setSending(true);
      setSuggestion(undefined);
      const turnstileToken = await turnstile.getToken();
      if (turnstileToken === null) {
        setSending(false);
        turnstile.reset();
        toast.error({ title: "Security check didn't finish", description: "Try again in a moment" });
        return false;
      }
      try {
        const res = await startEmailCode({ email: to.trim(), purpose, username: name, ...(turnstileToken ? { turnstileToken } : {}) });
        setEmail(to.trim().toLowerCase());
        setUsername(name);
        setSent({ ...res, at: Date.now() });
        setStep("code");
        track(again ? "code-resent" : "code-sent", { purpose });
        return true;
      } catch (err) {
        const e = codeError(err);
        if (e.status === 400 && e.reason === "typo" && e.suggestion) {
          const at = to.trim().lastIndexOf("@");
          setSuggestion(to.trim().slice(0, at + 1) + e.suggestion);
          track("code-failed", { purpose, reason: "typo" });
        } else if (e.status === 400 && (e.reason === "throwaway" || e.reason === "no-mail")) {
          toast.error(
            e.reason === "throwaway"
              ? { title: "Use an email you'll keep", description: "Throwaway addresses can't sign up" }
              : { title: "That email can't get mail", description: "Check the address" }
          );
          track("code-failed", { purpose, reason: "blocked-domain" });
        } else if (e.status === 409 && e.field === "username") {
          toast.error({ title: "That username is taken", description: "Try another one" });
          track("sign-up-failed", { reason: "taken" });
        } else if (e.status === 400) {
          toast.error({ title: e.field === "username" ? "Check your username" : "Check the email address", description: e.message?.replace(/\.$/, "") });
        } else if (e.status === 429) {
          toast.error({ title: "Too many codes", description: "Wait a little, then ask again" });
          track("code-failed", { purpose, reason: "rate-limit" });
        } else if (e.status === 503 && /codes/i.test(e.message ?? "")) {
          toast.error({ title: "Email codes are off for now", description: "Use your password or Google" });
          track("code-failed", { purpose, reason: "unavailable" });
        } else if (e.status === 403 || e.status === 503) {
          toast.error({ title: "Security check failed", description: "Try again in a moment" });
          track("code-failed", { purpose, reason: "security-check" });
        } else {
          toast.error({ title: "Couldn't send the code", description: "Try again in a moment" });
          track("code-failed", { purpose, reason: "error" });
        }
        return false;
      } finally {
        setSending(false);
        turnstile.reset();
      }
    },
    [purpose, turnstile]
  );

  const finish = useCallback(
    (s: SignedIn) => {
      setDone(true);
      signedIn(s, purpose);
    },
    [signedIn, purpose]
  );

  /** What a right code led to. */
  const land = useCallback(
    (r: CodeResult) => {
      if (r.next === "choose") {
        setTicket(r.ticket);
        setAccounts(r.accounts);
        setStep("choose");
      } else if (r.next === "username") {
        setTicket(r.ticket);
        if (r.message) toast.error({ title: "That username was just taken", description: "Pick another one" });
        setStep("username");
      } else {
        finish(r);
      }
    },
    [finish]
  );

  const restart = useCallback(() => {
    setStep("start");
    setSent(undefined);
    setSuggestion(undefined);
    setTicket("");
    setAccounts([]);
  }, []);

  return {
    purpose,
    step,
    email,
    username,
    sent,
    sending,
    suggestion,
    clearSuggestion: () => setSuggestion(undefined),
    ticket,
    accounts,
    done,
    send,
    resend: () => send(email, username, true),
    land,
    finish,
    restart,
  };
}

export type CodeFlow = ReturnType<typeof useCodeFlow>;

/** Title and line for the page heading at each step after the first. */
export function stepHeading(flow: CodeFlow): { title: string; sub?: string } | null {
  if (flow.step === "code") return { title: "Check your email", sub: `Enter the code we sent to ${flow.email}.` };
  if (flow.step === "choose") return { title: "Pick an account", sub: "This email has more than one." };
  if (flow.step === "username") return { title: "Pick a username", sub: "This email is new to Foursight." };
  return null;
}

/** The email field with the "Did you mean" line under it when the server spots a typo. */
export function EmailField({
  value,
  onChange,
  flow,
  label = "Email",
}: {
  value: string;
  onChange: (v: string) => void;
  flow: CodeFlow;
  label?: string;
}) {
  return (
    <div>
      <Field id="email" label={label} type="email" inputMode="email" autoComplete="email" value={value} onChange={(e) => onChange(e.target.value)} />
      {flow.suggestion && (
        <p className="rise-in mt-2 px-5 text-sm text-muted-foreground">
          Did you mean{" "}
          <button
            type="button"
            className="hit font-semibold text-brand hover:underline underline-offset-4"
            onClick={() => {
              onChange(flow.suggestion!);
              flow.clearSuggestion();
            }}
          >
            {flow.suggestion}
          </button>
          ?
        </p>
      )}
    </div>
  );
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Seconds until a new code can be sent. */
function useCountdown(sent?: { at: number; resendAfter: number }) {
  const left = () => (sent ? Math.max(0, Math.ceil((sent.at + sent.resendAfter * 1000 - Date.now()) / 1000)) : 0);
  const [n, setN] = useState(left);
  useEffect(() => {
    setN(left());
    if (!sent) return;
    const t = setInterval(() => {
      const v = left();
      setN(v);
      if (v === 0) clearInterval(t);
    }, 250);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sent?.at]);
  return n;
}

/** The code boxes, Continue, and sending a new code. Key it by the challenge so a new code starts clean. */
export function CodeStep({ flow }: { flow: CodeFlow }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ text: string; dead?: boolean }>();
  const [shake, setShake] = useState(0);
  const wait = useCountdown(flow.sent);

  async function check(value = code) {
    if (busy || flow.done || !flow.sent || value.length !== CODE_LENGTH || problem?.dead) return;
    setBusy(true);
    try {
      const r = await verifyEmailCode(flow.sent.challenge, value);
      flow.land(r);
    } catch (err) {
      const e = codeError(err);
      haptic("error");
      setShake((n) => n + 1);
      setCode("");
      if (e.status === 400 && e.reason === "wrong") {
        const left = e.triesLeft ?? 0;
        setProblem({ text: left > 0 && left <= 2 ? `That code isn't right. ${left} ${left === 1 ? "try" : "tries"} left.` : "That code isn't right." });
        track("code-failed", { purpose: flow.purpose, reason: "wrong" });
      } else if (e.status === 400 && (e.reason === "expired" || e.reason === "too-many")) {
        setProblem({ text: e.reason === "expired" ? "That code has expired. Send a new one." : "Too many tries. Send a new code.", dead: true });
        track("code-failed", { purpose: flow.purpose, reason: e.reason });
      } else if (e.status === 429) {
        setProblem({ text: "Too many tries. Wait a minute." });
        track("code-failed", { purpose: flow.purpose, reason: "rate-limit" });
      } else {
        setProblem({ text: "Something went wrong. Try again." });
        track("code-failed", { purpose: flow.purpose, reason: "error" });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        check();
      }}
    >
      <div data-shake={shake ? shake % 2 : undefined}>
        <CodeInput
          value={code}
          onChange={(v) => {
            setCode(v);
            if (problem && !problem.dead) setProblem(undefined);
          }}
          onComplete={(v) => check(v)}
          disabled={problem?.dead || flow.done}
          invalid={!!problem}
          autoFocus
        />
      </div>
      {/* One line under the boxes, always there, so nothing moves when it fills. */}
      <p role="status" className={cn("mt-3 h-5 px-1 text-sm", problem ? "text-negative" : "text-muted-foreground")}>
        {problem?.text ?? "It's good for 10 minutes."}
      </p>
      <Button type="submit" size="lg" className="w-full mt-6" aria-busy={busy || undefined} data-acting={busy || flow.done || undefined} disabled={problem?.dead}>
        <ActionLabel phase={flow.done ? "done" : busy ? "busy" : "idle"}>Continue</ActionLabel>
      </Button>
      <div className="mt-5 flex items-center justify-between text-sm">
        <button type="button" className="hit text-muted-foreground hover:text-foreground" onClick={flow.restart}>
          Use a different email
        </button>
        {wait > 0 ? (
          <span className="text-muted-foreground tabular-nums">Send again in {clock(wait)}</span>
        ) : (
          <button type="button" className="hit font-semibold text-brand hover:underline underline-offset-4 disabled:opacity-50" disabled={flow.sending} onClick={() => flow.resend()}>
            Send a new code
          </button>
        )}
      </div>
    </form>
  );
}

/** When the email has more than one account: one row each. */
export function ChooseStep({ flow }: { flow: CodeFlow }) {
  const [picking, setPicking] = useState<string>();
  return (
    <div className="grid gap-2">
      {flow.accounts.map((a) => (
        <button
          key={a.username}
          type="button"
          disabled={!!picking}
          onClick={async () => {
            setPicking(a.username);
            try {
              flow.finish(await chooseCodeAccount(flow.ticket, a.username));
            } catch (err) {
              setPicking(undefined);
              const e = codeError(err);
              if (e.status === 401) {
                toast.error({ title: "That took too long", description: "Ask for a new code" });
                flow.restart();
              } else toast.error({ title: "Couldn't sign in", description: "Try again in a moment" });
            }
          }}
          className="w-full h-16 px-5 rounded-2xl bg-muted hover:bg-foreground/10 transition-colors flex items-center justify-between gap-3 text-left disabled:opacity-60"
        >
          <span className="min-w-0">
            <span className="block font-semibold truncate">{a.displayName}</span>
            <span className="block text-sm text-muted-foreground truncate">@{a.username}</span>
          </span>
          {picking === a.username && <ActionLabel phase={flow.done ? "done" : "busy"}>{""}</ActionLabel>}
        </button>
      ))}
    </div>
  );
}

const fromEmail = (email: string) =>
  email
    .split("@")[0]
    .replace(/[^a-zA-Z0-9._-]/g, "")
    .slice(0, 32);

/** A first username for an email with no account yet. */
export function UsernameStep({ flow }: { flow: CodeFlow }) {
  const [name, setName] = useState(() => flow.username ?? fromEmail(flow.email));
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        const u = name.trim();
        if (!/^[a-zA-Z0-9._-]{3,32}$/.test(u)) {
          toast.error({ title: "Check your username", description: "3 to 32 letters, numbers, dots, dashes or underscores" });
          return;
        }
        setBusy(true);
        try {
          flow.finish(await finishCodeSignUp(flow.ticket, u));
        } catch (err) {
          const e = codeError(err);
          if (e.status === 409) {
            toast.error({ title: "That username is taken", description: "Try another one" });
            track("sign-up-failed", { reason: "taken" });
          } else if (e.status === 401) {
            toast.error({ title: "That took too long", description: "Ask for a new code" });
            flow.restart();
          } else if (e.status === 400) {
            toast.error({ title: "Check your username", description: e.message?.replace(/\.$/, "") });
          } else {
            toast.error({ title: "Something went wrong", description: "Try again in a moment" });
            track("sign-up-failed", { reason: "error" });
          }
        } finally {
          setBusy(false);
        }
      }}
    >
      <Field id="username" label="Username" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus value={name} onChange={(e) => setName(e.target.value)} />
      <Button type="submit" size="lg" className="w-full !mt-8" aria-busy={busy || undefined} data-acting={busy || flow.done || undefined}>
        <ActionLabel phase={flow.done ? "done" : busy ? "busy" : "idle"}>Create account</ActionLabel>
      </Button>
      <Agree />
    </form>
  );
}

const quiet = "whitespace-nowrap text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground";

/** The line under any button that makes an account. */
export function Agree({ className }: { className?: string }) {
  return (
    <p className={cn("mt-5 text-balance text-center text-[13px] text-muted-foreground", className)}>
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
  );
}
