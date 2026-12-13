"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AppWindow, Laptop, ShieldAlert, ShieldCheck, Wallet } from "lucide-react";
import { AuthSwitch } from "@/app/components/auth/AuthState";
import { Button, LinkButton } from "@/app/components/ds/Button";
import { Segmented } from "@/app/components/ds/Segmented";
import { Skeleton } from "@/app/components/ds/Skeleton";
import { LogoMark } from "@/app/components/ds/Logo";
import { AppTile, FoursightTile } from "@/app/components/agents/AppTile";
import { appForDomain } from "@/app/lib/agent/apps";
import { toast } from "@/app/components/ds/Toast";
import { answerConnectRequest, errorMessage, getConnectRequest, type ConnectRequest, type Scope } from "@/app/lib/api";
import { rememberAfterSignIn } from "@/app/lib/after-sign-in";
import { track } from "@/app/lib/analytics";
import { cn } from "@/app/lib/utils";

const card = "mx-auto w-full max-w-md rounded-3xl border border-border bg-background p-6 sm:p-8";

/** The card's height depends on the app, your sign-in and line wraps, so the page keeps a fixed
 *  height that fits the tallest card: the footer below never moves while it loads. */
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[60rem] px-4 pt-10 md:pt-20 pb-24">
      <div className={card}>{children}</div>
    </div>
  );
}

/** Same boxes as the loaded card, so nothing moves when it fills in. */
function CardSkeleton() {
  return (
    <Shell>
      <div aria-hidden>
        <div className="flex items-center justify-center gap-3">
          <Skeleton className="size-14 rounded-[16px]" />
          <span className="w-14" />
          <Skeleton className="size-14 rounded-[16px]" />
        </div>
        <Skeleton className="mx-auto mt-6 h-7 w-56" />
        <Skeleton className="mx-auto mt-3 h-4 w-40" />
        <Skeleton className="mt-6 h-[104px] w-full rounded-2xl" />
        <Skeleton className="mt-6 h-11 w-full" />
        <Skeleton className="mt-3 h-11 w-full" />
      </div>
    </Shell>
  );
}

function Fact({ icon: Icon, children, warn }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode; warn?: boolean }) {
  return (
    <li className="flex gap-3 text-sm leading-relaxed">
      <Icon className={cn("mt-0.5 size-4 shrink-0", warn ? "text-negative" : "text-muted-foreground")} />
      <span className="text-muted-foreground">{children}</span>
    </li>
  );
}

function Approve({ handle, req }: { handle: string; req: ConnectRequest }) {
  const asksTrade = req.scopes.includes("trade");
  const [scope, setScope] = useState<Scope>(asksTrade ? "trade" : "read");
  const [busy, setBusy] = useState<null | "approve" | "deny">(null);
  useEffect(() => {
    track("agent-connect-started", { access: asksTrade ? "trade" : "read" });
  }, [asksTrade]);
  async function answer(decision: "approve" | "deny") {
    setBusy(decision);
    try {
      const next = await answerConnectRequest(handle, decision, scope === "trade" ? ["read", "trade"] : ["read"]);
      track("agent-connect-finished", { result: decision === "approve" ? "allowed" : "denied", access: scope });
      // The rest happens on Foursight's server, which then sends you back to the app.
      window.location.assign(next);
    } catch (err) {
      setBusy(null);
      toast.error({ title: errorMessage(err, "That didn't go through. Start again from your app.") });
    }
  }
  return (
    <>
      <div className="mt-6">
        <p className="text-[15px] font-medium">What can it do?</p>
        <div className="mt-3">
          <Segmented
            look="solid"
            label="Access"
            value={scope}
            onChange={setScope}
            fill="phone"
            options={[
              { value: "read", label: "Read only" },
              { value: "trade", label: "Read and trade" },
            ]}
          />
        </div>
        <p className="mt-3 min-h-[2.5rem] text-sm text-muted-foreground">
          {scope === "trade"
            ? "See your portfolio and prices, and place or cancel orders."
            : "See your portfolio, orders and prices. It can't place orders."}
        </p>
      </div>
      <div className="mt-6 flex flex-col gap-3">
        <Button size="lg" onClick={() => answer("approve")} disabled={!!busy}>
          {busy === "approve" ? "Allowing…" : "Allow"}
        </Button>
        <Button size="lg" variant="secondary" onClick={() => answer("deny")} disabled={!!busy}>
          Don&apos;t allow
        </Button>
      </div>
    </>
  );
}

function ConnectContent() {
  const params = useSearchParams();
  const handle = params.get("request") ?? "";
  const [req, setReq] = useState<ConnectRequest | null | "loading" | "error">("loading");

  useEffect(() => {
    if (!handle) return setReq(null);
    let live = true;
    getConnectRequest(handle)
      .then((r) => live && setReq(r))
      .catch(() => live && setReq("error"));
    return () => {
      live = false;
    };
  }, [handle]);

  if (req === "loading") return <CardSkeleton />;
  if (req === null || req === "error" || req.decided) {
    return (
      <Shell>
        <LogoMark size={44} />
        <h1 className="mt-6 font-display text-2xl font-semibold tracking-tight">
          {req === "error" ? "This didn't load" : "This sign-in has expired"}
        </h1>
        <p className="mt-2 text-muted-foreground">
          {req === "error" ? "Check your connection and refresh the page." : "Start again from your app."}
        </p>
        <LinkButton href="/agents" variant="secondary" className="mt-6 w-full">
          How connecting works
        </LinkButton>
      </Shell>
    );
  }

  const name = req.app.name || "An app";
  // A logo only for an app whose home Foursight checked; its name alone could be anyone's.
  const known = req.app.verified ? appForDomain(req.app.domain) : undefined;
  return (
    <Shell>
      <div className="flex items-center justify-center gap-3" aria-hidden>
        {known ? (
          <AppTile app={known} size={56} className="-rotate-[5deg]" />
        ) : (
          <span className="app-tile grid size-14 -rotate-[5deg] place-items-center rounded-[16px]">
            <AppWindow className="size-6 text-muted-foreground" />
          </span>
        )}
        <span className="link-dots h-2 w-14" />
        <FoursightTile size={56} className="rotate-[5deg]" />
      </div>
      <h1 className="mt-6 text-center font-display text-2xl font-semibold tracking-tight break-words">{name} wants to use your Foursight account</h1>
      <ul className="mt-5 space-y-2.5 rounded-2xl bg-muted/60 p-4">
        {req.app.verified ? (
          <Fact icon={ShieldCheck}>Published at {req.app.domain}</Fact>
        ) : (
          <Fact icon={ShieldAlert} warn>
            Foursight can&apos;t check who made this app. Only allow it if you just started connecting from an app you trust.
          </Fact>
        )}
        {req.localApp ? (
          <Fact icon={Laptop}>Runs on your computer</Fact>
        ) : (
          <Fact icon={AppWindow}>Sends you back to {req.redirectHost}</Fact>
        )}
        <Fact icon={Wallet}>Practice money only. Disconnect any time in Settings.</Fact>
      </ul>
      <AuthSwitch
        signedIn={<Approve handle={handle} req={req} />}
        signedOut={
          <div className="mt-6 flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">Sign in to choose what it can do.</p>
            <LinkButton
              href="/login"
              size="lg"
              onClick={() => {
                track("cta-click", { place: "connect", target: "login" });
                rememberAfterSignIn(`/connect?request=${encodeURIComponent(handle)}`);
              }}
            >
              Sign in
            </LinkButton>
            <LinkButton
              href="/signup"
              size="lg"
              variant="secondary"
              onClick={() => {
                track("cta-click", { place: "connect", target: "signup" });
                rememberAfterSignIn(`/connect?request=${encodeURIComponent(handle)}`);
              }}
            >
              Create an account
            </LinkButton>
          </div>
        }
      />
    </Shell>
  );
}

export default function ConnectPage() {
  return (
    <Suspense fallback={<CardSkeleton />}>
      <ConnectContent />
    </Suspense>
  );
}
