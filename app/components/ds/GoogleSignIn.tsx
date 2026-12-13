"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { GoogleButton } from "@/app/components/ds/Auth";
import { toast } from "@/app/components/ds/Toast";
import { googleAuthURL, googleFedcmConfig, googleIdTokenSignIn } from "@/app/lib/api";
import { saveSession } from "@/app/lib/session";
import { takeAfterSignIn } from "@/app/lib/after-sign-in";

/** The parts of Google's sign-in library (accounts.google.com/gsi/client) used here. */
type Gsi = {
  accounts: {
    id: {
      initialize: (cfg: Record<string, unknown>) => void;
      renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
    };
  };
};
declare global {
  interface Window {
    google?: Gsi;
  }
}

const GSI_SRC = "https://accounts.google.com/gsi/client";
let gsiLoading: Promise<Gsi> | null = null;

export function loadGsi(): Promise<Gsi> {
  gsiLoading ??= new Promise<Gsi>((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve(window.google);
    const s = document.createElement("script");
    s.src = GSI_SRC;
    s.async = true;
    s.onload = () => (window.google?.accounts?.id ? resolve(window.google) : reject(new Error("gsi")));
    s.onerror = () => reject(new Error("gsi"));
    document.head.appendChild(s);
  }).catch((err) => {
    gsiLoading = null;
    throw err;
  });
  return gsiLoading;
}

/** Chrome and Edge, desktop and Android: the browser shows its own account chooser. */
export const hasFedCM = () => "IdentityCredential" in window;
const noSubscribe = () => () => {};

/**
 * "Continue with Google". Where the browser supports FedCM it signs in through the
 * browser's own account chooser, so the page (and the installed app) never navigates
 * away. Elsewhere, or if Google's library can't load, it falls back to the redirect
 * through Google that the site has always used.
 */
export function GoogleSignIn({ context, label }: { context: "signin" | "signup"; label: string }) {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const slot = useRef<HTMLDivElement>(null);
  // False on the server and in browsers without FedCM: those get the redirect button.
  const fedcm = useSyncExternalStore(noSubscribe, hasFedCM, () => false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const mode = !fedcm || failed ? "redirect" : ready ? "fedcm" : "loading";

  useEffect(() => {
    if (!fedcm) return;
    let live = true;
    (async () => {
      try {
        const [{ clientId, nonce }, gsi] = await Promise.all([googleFedcmConfig(), loadGsi()]);
        if (!live || !slot.current) return;
        gsi.accounts.id.initialize({
          client_id: clientId,
          nonce,
          context,
          use_fedcm_for_button: true,
          callback: async ({ credential }: { credential?: string }) => {
            if (!credential) return;
            try {
              saveSession(await googleIdTokenSignIn(credential, nonce));
              router.replace(takeAfterSignIn());
            } catch {
              toast.error({ title: "Google sign-in failed", description: "Try again in a moment" });
              // Each nonce is good for one sign-in; set up a fresh one.
              setAttempt((n) => n + 1);
            }
          },
        });
        slot.current.replaceChildren();
        gsi.accounts.id.renderButton(slot.current, {
          type: "standard",
          theme: resolvedTheme === "light" ? "outline" : "filled_black",
          size: "large",
          shape: "pill",
          text: context === "signup" ? "signup_with" : "continue_with",
          logo_alignment: "center",
          width: Math.min(400, Math.round(slot.current.getBoundingClientRect().width)),
        });
        setReady(true);
      } catch {
        if (live) setFailed(true);
      }
    })();
    return () => {
      live = false;
    };
  }, [fedcm, context, resolvedTheme, router, attempt]);

  return (
    <>
      {/* Google draws its button in here; the space is held so nothing jumps when it appears. */}
      <div ref={slot} className={mode === "redirect" ? "hidden" : "flex h-12 w-full items-center justify-center"} />
      {mode === "redirect" && <GoogleButton onClick={() => (window.location.href = googleAuthURL())} label={label} />}
    </>
  );
}
