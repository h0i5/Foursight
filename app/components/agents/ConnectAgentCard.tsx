"use client";

import { useEffect, useState } from "react";
import { appNamed } from "@/app/lib/agent/apps";
import { AppMark } from "@/app/components/agents/AppTile";
import { Button, LinkButton } from "@/app/components/ds/Button";
import { getConnections } from "@/app/lib/api";
import { cn } from "@/app/lib/utils";

const DISMISSED = "fs_agents_card_dismissed";
const CONNECTED = "fs_agents_connected";
const CLAUDE = appNamed("Claude")!;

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

/** A two-line chat: what asking your AI looks like. */
function ChatStage() {
  return (
    <div
      className="flex flex-col gap-2 rounded-2xl bg-background p-4 text-[13px] leading-snug"
      aria-hidden
    >
      <p className="ml-auto max-w-[85%] rounded-xl bg-muted px-3 py-2">
        Buy 5 TCS if it dips under ₹3,400
      </p>
      <p className="flex max-w-[90%] items-start gap-2">
        <AppMark app={CLAUDE} size={16} className="mt-0.5" />
        <span>Done. Your order waits for ₹3,400 and fills on its own.</span>
      </p>
    </div>
  );
}

/**
 * A card under the dashboard watchlist pointing to /agents. Shown only until the person
 * connects an app or presses Not now; after that the account menu still has the way in. It
 * sits at the bottom of its column, so appearing or closing moves nothing below it.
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
    <section
      data-agent-card
      className={cn("rounded-3xl bg-muted/60 p-2", className)}
      aria-labelledby="agent-card-title"
    >
      <ChatStage />
      <div className="p-4 pb-2">
        <h2 id="agent-card-title" className="font-semibold">
          Connect your AI
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Ask Claude, ChatGPT or Cursor to check prices and trade your practice
          account.
        </p>
        <div className="mt-4 flex items-center gap-2">
          <LinkButton href="/agents" size="sm">
            Set it up
          </LinkButton>
          <Button variant="ghost" size="sm" onClick={close}>
            Not now
          </Button>
        </div>
      </div>
    </section>
  );
}
