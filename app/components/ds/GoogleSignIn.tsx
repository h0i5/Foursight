"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { GoogleButton } from "@/app/components/ds/Auth";
import { toast } from "@/app/components/ds/Toast";
import { googleAuthURL, googleFedcmConfig, googleIdTokenSignIn } from "@/app/lib/api";
import { saveSession } from "@/app/lib/session";
import { takeAfterSignIn } from "@/app/lib/after-sign-in";
import { track } from "@/app/lib/analytics";
import { cn } from "@/app/lib/utils";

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
 *
 * Our own button is drawn from the first paint and always works (by redirect). Google's
 * button is drawn on top of it, hidden, and only fades in once Google has finished drawing
 * it (its frame has a size), so the plain button never jumps to the account button.
 */
export function GoogleSignIn({ context, label }: { context: "signin" | "signup"; label: string }) {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const slot = useRef<HTMLDivElement>(null);
  // False on the server and in browsers without FedCM: those keep the redirect button.
  const fedcm = useSyncExternalStore(noSubscribe, hasFedCM, () => false);
  const [shown, setShown] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Wait for the real theme, so Google's button isn't drawn once dark and again light.
    if (!fedcm || !resolvedTheme) return;
    let live = true;
    let watch: MutationObserver | undefined;
    let giveUp: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      try {
        const [{ clientId, nonce }, gsi] = await Promise.all([googleFedcmConfig(), loadGsi()]);
        const el = slot.current;
        if (!live || !el) return;
        gsi.accounts.id.initialize({
          client_id: clientId,
          nonce,
          context,
          use_fedcm_for_button: true,
          callback: async ({ credential }: { credential?: string }) => {
            if (!credential) return;
            try {
              const { newAccount, ...session } = await googleIdTokenSignIn(credential, nonce);
              saveSession(session);
              track(newAccount ? "sign-up" : "sign-in", { method: "google" });
              router.replace(takeAfterSignIn());
            } catch {
              track("sign-in-failed", { method: "google", reason: "error" });
              toast.error({ title: "Google sign-in failed", description: "Try again in a moment" });
              // Each nonce is good for one sign-in; set up a fresh one.
              setAttempt((n) => n + 1);
            }
          },
        });
        el.replaceChildren();
        // Google first draws a plain button, then swaps in its own frame (with the
        // account, when there is one) once that frame has loaded. Show it only then.
        const drawn = () => {
          const frame = el.querySelector("iframe");
          return !!frame && frame.offsetWidth > 0 && frame.offsetHeight > 0;
        };
        const reveal = () => {
          if (!live || !drawn()) return;
          watch?.disconnect();
          clearTimeout(giveUp);
          // One more frame so the frame has painted before it fades in.
          requestAnimationFrame(() => live && setShown(true));
        };
        watch = new MutationObserver(reveal);
        watch.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ["style"] });
        // If Google never finishes, our own button stays and still signs in.
        giveUp = setTimeout(() => watch?.disconnect(), 8000);
        gsi.accounts.id.renderButton(el, {
          type: "standard",
          theme: resolvedTheme === "light" ? "outline" : "filled_black",
          size: "large",
          shape: "pill",
          text: context === "signup" ? "signup_with" : "continue_with",
          logo_alignment: "center",
          width: Math.min(400, Math.round(el.getBoundingClientRect().width)),
        });
        reveal();
      } catch {
        // Our own button is already there and signs in by redirect.
      }
    })();
    return () => {
      live = false;
      watch?.disconnect();
      clearTimeout(giveUp);
      // Redrawn (theme change, new attempt): our button covers until Google's is ready again.
      setShown(false);
    };
  }, [fedcm, context, resolvedTheme, router, attempt]);

  return (
    <div className="relative h-12 w-full">
      <div
        inert={shown}
        className={cn(
          "absolute inset-0 transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none",
          shown && "pointer-events-none scale-[0.98] opacity-0"
        )}
      >
        <GoogleButton onClick={() => (window.location.href = googleAuthURL())} label={label} />
      </div>
      {/* Google draws its button in here. Its frame is a light page: color-scheme light
          keeps the browser from painting a white box behind it in dark mode. */}
      <div
        ref={slot}
        inert={!shown}
        aria-hidden={!shown || undefined}
        className={cn(
          "absolute inset-0 flex items-center justify-center [color-scheme:light] transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none",
          shown ? "opacity-100" : "pointer-events-none scale-[0.98] opacity-0"
        )}
      />
    </div>
  );
}
