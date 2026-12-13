"use client";
import { useState } from "react";
import type { IconType } from "react-icons";
import { Plug, SquareTerminal } from "lucide-react";
import { useAutoHeight } from "@/app/components/ds/AutoHeight";
import { AppTile } from "@/app/components/agents/AppTile";
import { appNamed, type AgentApp } from "@/app/lib/agent/apps";
import type { ClientId } from "@/app/lib/agent/connect";
import { cn } from "@/app/lib/utils";
import { CopyButton } from "./CopyButton";

type Client = { id: ClientId; name: string; steps: string[]; code?: string };

const TILE: Record<ClientId, AgentApp> = {
  claude: appNamed("Claude")!,
  chatgpt: appNamed("ChatGPT")!,
  cursor: appNamed("Cursor")!,
  "claude-code": { name: "Claude Code", Icon: SquareTerminal as unknown as IconType, color: "#D97757" },
  other: { name: "Others", Icon: Plug as unknown as IconType, color: "ink" },
};

/** The server address, a tile for each app, then that app's steps. */
export function ConnectSteps({ url, clients }: { url: string; clients: Client[] }) {
  const [id, setId] = useState<ClientId>(clients[0].id);
  const c = clients.find((x) => x.id === id) ?? clients[0];
  // The steps box slides to each app's own height, so a short one leaves no gap.
  const { inner, style } = useAutoHeight();
  return (
    <div className="text-left">
      <div className="flex items-center gap-2 rounded-full border border-border bg-background py-1.5 pl-5 pr-1.5">
        <code className="min-w-0 flex-1 truncate font-mono text-[13px]">{url}</code>
        <CopyButton text={url} />
      </div>

      <div role="radiogroup" aria-label="App" className="mt-8 grid grid-cols-5 gap-2 sm:gap-3">
        {clients.map((x) => {
          const on = x.id === c.id;
          return (
            <button
              key={x.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setId(x.id)}
              className={cn(
                "flex flex-col items-center gap-2 px-1 pb-2.5 pt-3",
                on ? "rounded-2xl bg-brand/[0.08] ring-1 ring-brand/40" : "row-hover",
              )}
            >
              <AppTile app={TILE[x.id]} size={44} />
              <span className={cn("text-[12.5px] font-medium leading-tight", on ? "text-foreground" : "text-muted-foreground")}>{x.name}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-5 overflow-hidden rounded-3xl bg-muted/60" style={style}>
        <div ref={inner} className="p-5 sm:p-6">
          <ol className="space-y-4">
            {c.steps.map((s, i) => (
              <li key={`${c.id}${i}`} className="flex gap-4">
                <span className="w-7 shrink-0 font-display text-[28px] font-semibold leading-none tabular-nums text-brand" aria-hidden>
                  {i + 1}
                </span>
                <span className="pt-0.5 text-[15px] leading-relaxed text-muted-foreground">{s}</span>
              </li>
            ))}
          </ol>
          {c.code ? (
            <div className="relative mt-5 rounded-2xl bg-background">
              <pre className="overflow-x-auto px-4 py-3.5 pr-24 font-mono text-[12.5px] leading-5">{c.code}</pre>
              {/* The button's own .hit sets position: relative, so it's placed by a wrapper. */}
              <div className="absolute right-2 top-2">
                <CopyButton text={c.code} />
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
