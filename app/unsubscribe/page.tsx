"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LogoMark } from "@/app/components/ds/Logo";
import { Button, LinkButton } from "@/app/components/ds/Button";
import { ActionLabel, useAction } from "@/app/components/ds/ActionLabel";
import { toast } from "@/app/components/ds/Toast";
import { emailLinkSet, emailLinkStatus, errorMessage } from "@/app/lib/api";
import { track } from "@/app/lib/analytics";

const TITLE = "Email updates";

/**
 * StatusScreen's look, with the heading, the line under it and the buttons each in a slot
 * of fixed height, so moving from loading to a choice to the result never moves anything.
 * While loading, the heading is left empty: its words differ by state, and a line of new
 * width would count as moving.
 */
function Screen({ title, body, busy = false, actions }: { title: string; body?: string; busy?: boolean; actions?: React.ReactNode }) {
  return (
    <div className="px-4 py-20 md:py-28 grid place-items-center text-center" role={busy ? "status" : undefined} aria-live={busy ? "polite" : undefined}>
      <div className="w-full max-w-sm">
        <LogoMark size={48} className="mx-auto" />
        <h1 className="mt-6 h-9 font-display text-3xl font-semibold tracking-tight truncate">{busy ? <span className="sr-only">{title}</span> : title}</h1>
        <p className="mt-3 h-[4.5rem] leading-6 text-muted-foreground">{body}</p>
        <div className="mt-5 h-11 flex items-center justify-center gap-3">
          {busy ? <span aria-hidden className="h-5 w-5 rounded-full border-2 border-muted border-t-brand animate-spin" /> : actions}
        </div>
      </div>
    </div>
  );
}

/**
 * Where the unsubscribe link in an email lands. The link carries the account and a signature,
 * so no sign-in is needed. Opening the page changes nothing, because link checkers in mail
 * apps open links too: turning emails off takes a press. A mail app's own unsubscribe button
 * posts to the server directly and never comes here.
 */
function Unsubscribe() {
  const params = useSearchParams();
  const u = params.get("u") ?? "";
  const t = params.get("t") ?? "";
  const [on, setOn] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const action = useAction({ hold: 600 });

  const complete = Boolean(u && t);

  useEffect(() => {
    if (!complete) return;
    emailLinkStatus({ u, t })
      .then((p) => setOn(p.productUpdates))
      .catch((err) => setError(errorMessage(err, "This link didn't load. Try again in a moment.")));
  }, [u, t, complete]);

  // The tick shows on the pressed button, then the screen moves on.
  const change = (next: boolean) =>
    action.run(
      async () => {
        try {
          await emailLinkSet({ u, t }, next);
          track("email-updates", { on: next ? "yes" : "no", from: "link" });
          return true;
        } catch (err) {
          toast.error({ title: "That didn't save", description: errorMessage(err, "Try again in a moment") });
          return false;
        }
      },
      () => setOn(next)
    );

  const problem = complete ? error : "This link isn't complete. You can turn emails off in Settings.";
  if (problem)
    return (
      <Screen
        title={TITLE}
        body={problem}
        actions={
          <LinkButton href="/settings" variant="secondary">
            Open Settings
          </LinkButton>
        }
      />
    );
  if (on == null) return <Screen busy title={TITLE} />;
  if (on)
    return (
      <Screen
        title="Stop product emails?"
        body="You won't get emails about new features. Your account stays as it is."
        actions={
          <Button onClick={() => change(false)} {...action.buttonProps}>
            <ActionLabel phase={action.phase}>Unsubscribe</ActionLabel>
          </Button>
        }
      />
    );
  return (
    <Screen
      title="You're unsubscribed"
      body="You won't get product emails from Foursight. You can turn them back on here or in Settings."
      actions={
        <>
          <Button variant="secondary" onClick={() => change(true)} {...action.buttonProps}>
            <ActionLabel phase={action.phase}>Turn back on</ActionLabel>
          </Button>
          <LinkButton href="/">Open Foursight</LinkButton>
        </>
      }
    />
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Screen busy title={TITLE} />}>
      <Unsubscribe />
    </Suspense>
  );
}
