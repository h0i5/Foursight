"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { appNamed } from "@/app/lib/agent/apps";
import { AppMark } from "@/app/components/agents/AppTile";
import { getConnections } from "@/app/lib/api";
import { cn } from "@/app/lib/utils";

const DISMISSED = "fs_agents_card_dismissed";
const CONNECTED = "fs_agents_connected";
const LOGOS = ["Claude", "ChatGPT", "Cursor"].map((n) => appNamed(n)!);

const flag = (key: string) => {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
};
const setFlag = (key: string) => {
  try {
    localStorage.setItem(key, "1");
  } catch {}
};

/**
 * A quiet row under the dashboard watchlist pointing to /agents. Shown only until the person
 * connects an app or closes it; after that the account menu still has the way in. It sits at
 * the bottom of its column, so appearing or closing moves nothing below it.
 */
export function ConnectAgentCard({ className }: { className?: string }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (flag(DISMISSED) || flag(CONNECTED)) return;
    let live = true;
    getConnections()
      .then((c) => {
        if (c.apps.length > 0) setFlag(CONNECTED);
        else if (live) setShow(true);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  if (!show) return null;

  const close = () => {
    setFlag(DISMISSED);
    setShow(false);
  };

  return (
    <div className={cn("flex items-center gap-4 border-t border-border pt-5", className)}>
      <Link href="/agents" className="group flex min-w-0 flex-1 items-center gap-4">
        <span className="flex shrink-0 items-center -space-x-2" aria-hidden>
          {LOGOS.map((a) => (
            <span key={a.name} className="grid size-8 place-items-center rounded-full bg-background ring-1 ring-border">
              <AppMark app={a} size={15} />
            </span>
          ))}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 font-semibold">
            Connect your AI
            <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
          <span className="block text-sm text-muted-foreground">Let Claude or ChatGPT trade your practice account.</span>
        </span>
      </Link>
      <button
        type="button"
        onClick={close}
        aria-label="Not now"
        className="hit -mr-2 grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
