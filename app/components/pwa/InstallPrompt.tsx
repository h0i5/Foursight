"use client";

import { useState, useSyncExternalStore } from "react";
import { useMounted } from "@/app/hooks/useMounted";
import { Share, SquarePlus, X } from "lucide-react";
import { Button } from "@/app/components/ds/Button";
import { LogoMark } from "@/app/components/ds/Logo";
import { Sheet } from "@/app/components/ds/Sheet";
import { cn } from "@/app/lib/utils";
import { VISITS, installOffer, isIOS, isStandalone, onInstallChange, promptInstall } from "./install";

const DISMISSED = "fs_install_dismissed_until";
const QUIET_DAYS = 60;

function stored(key: string): number {
  try {
    return Number(localStorage.getItem(key) ?? 0);
  } catch {
    return 0;
  }
}

/** True while a closed card should stay away. */
const resting = () => stored(DISMISSED) > Date.now();

/**
 * A quiet row offering to add Foursight to the home screen. Shown only from the second
 * visit, only where installing is possible (Chrome and Edge's offer, or iPhone and iPad by
 * hand), never inside the installed app, and not again for 60 days once closed.
 */
export function InstallPrompt({ className }: { className?: string }) {
  const mounted = useMounted();
  const offered = useSyncExternalStore(onInstallChange, () => installOffer() !== null, () => false);
  const [closed, setClosed] = useState(false);
  const [steps, setSteps] = useState(false);

  const hidden = !mounted || closed || isStandalone() || resting() || stored(VISITS) < 2;
  const mode = hidden ? null : offered ? "prompt" : isIOS() ? "ios" : null;

  if (!mode) return null;

  const close = () => {
    try {
      localStorage.setItem(DISMISSED, String(Date.now() + QUIET_DAYS * 864e5));
    } catch {}
    setClosed(true);
  };

  const install = async () => {
    if (mode === "ios") return setSteps(true);
    if (await promptInstall()) setClosed(true);
  };

  return (
    <>
      <div className={cn("flex items-center gap-4 border-t border-border pt-5", className)}>
        <LogoMark size={40} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Add Foursight to your home screen</p>
        </div>
        <Button size="sm" onClick={install}>
          {mode === "ios" ? "How" : "Install"}
        </Button>
        <button
          type="button"
          onClick={close}
          aria-label="Not now"
          className="hit -mr-2 grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <InstallSteps open={steps} onClose={() => setSteps(false)} />
    </>
  );
}

/** iPhone and iPad have no install dialog: these are the two taps in Safari's Share menu. */
export function InstallSteps({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Add to home screen">
      <ol className="space-y-5 pb-2">
        <li className="flex items-center gap-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted">
            <Share className="h-5 w-5" />
          </span>
          <span>
            Tap <span className="font-semibold">Share</span> in your browser&apos;s toolbar
          </span>
        </li>
        <li className="flex items-center gap-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted">
            <SquarePlus className="h-5 w-5" />
          </span>
          <span>
            Choose <span className="font-semibold">Add to Home Screen</span>, then <span className="font-semibold">Add</span>
          </span>
        </li>
      </ol>
    </Sheet>
  );
}

/**
 * How this browser can install Foursight right now: its own dialog ("prompt"), the Share
 * menu steps on iPhone and iPad ("ios"), or not at all (null, also inside the installed app).
 */
export function useInstallMode(): "prompt" | "ios" | null {
  const mounted = useMounted();
  const offered = useSyncExternalStore(onInstallChange, () => installOffer() !== null, () => false);
  if (!mounted || isStandalone()) return null;
  return offered ? "prompt" : isIOS() ? "ios" : null;
}
