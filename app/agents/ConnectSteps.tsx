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
import { track } from "@/app/lib/analytics";

type Client = { id: ClientId; name: string; steps: string[]; code?: string };

const TILE: Record<ClientId, AgentApp> = {
  claude: appNamed("Claude")!,
  chatgpt: appNamed("ChatGPT")!,
  cursor: appNamed("Cursor")!,
  "claude-code": { name: "Claude Code", Icon: SquareTerminal as unknown as IconType, color: "#D97757" },
  other: { name: "Others", Icon: Plug as unknown as IconType, color: "ink" },
};

/** On phones the fourth and fifth tiles sit centred under the first three. */
const PHONE_ROW_2 = ["col-start-2 sm:col-start-auto", "col-start-4 sm:col-start-auto"];

/** Lets a long address wrap after a dot or slash, not mid-word. Copying still gives the plain text. */
function breakable(code: string) {
  const parts = code.split(/([./])/);
  return parts.flatMap((part, i) => (i % 2 && /^[^\s./]/.test(parts[i + 1] ?? "") ? [part, <wbr key={i} />] : [part]));
}

/** The server address, a tile for each app, then that app's steps. */
export function ConnectSteps({ url, clients }: { url: string; clients: Client[] }) {
  const [id, setId] = useState<ClientId>(clients[0].id);
  const c = clients.find((x) => x.id === id) ?? clients[0];
  // The steps box slides to each app's own height, so a short one leaves no gap.
  const { inner, style } = useAutoHeight();
  const [, scheme = "", rest = url] = url.match(/^(https?:\/\/)(.*)$/) ?? [];
  return (
    <div className="text-left">
      <div className="flex items-center gap-2 rounded-full border border-border bg-background py-1.5 pl-4 pr-1.5 sm:pl-5">
        {/* Phones show the address without https:// so it fits whole; Copy still copies all of it. */}
        <code className="min-w-0 flex-1 truncate font-mono text-[12.5px] sm:text-[13px]">
          {scheme && <span className="max-sm:hidden">{scheme}</span>}
          {rest}
        </code>
        <CopyButton text={url} compact what={{ what: "server-address", app: c.id }} />
      </div>

      {/* Phones: three over two, every tile the same size. Wider screens: one row of five. */}
      <div role="radiogroup" aria-label="App" className="mt-8 grid grid-cols-6 gap-2 sm:grid-cols-5 sm:gap-3">
        {clients.map((x, i) => {
          const on = x.id === c.id;
          return (
            <button
              key={x.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                if (x.id !== c.id) track("agent-app-pick", { app: x.id });
                setId(x.id);
              }}
              className={cn(
                "col-span-2 flex min-w-0 flex-col items-center gap-2 px-1 pb-2.5 pt-3 sm:col-span-1",
                PHONE_ROW_2[i - 3],
                on ? "rounded-2xl bg-brand/[0.08] ring-1 ring-brand/40" : "row-hover",
              )}
            >
              <AppTile app={TILE[x.id]} size={44} named={false} />
              <span className={cn("whitespace-nowrap text-[12.5px] font-medium leading-tight", on ? "text-foreground" : "text-muted-foreground")}>
                {x.name}
              </span>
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
              {/* Lines wrap rather than scroll, so the right padding keeps every line clear of Copy. */}
              <pre className="whitespace-pre-wrap py-3.5 pl-4 pr-14 font-mono text-[12.5px] leading-5 [overflow-wrap:anywhere] sm:pr-28">
                {breakable(c.code)}
              </pre>
              {/* The button's own .hit sets position: relative, so it's placed by a wrapper. */}
              <div className="absolute right-2 top-2">
                <CopyButton text={c.code} compact what={{ what: "setup-code", app: c.id }} />
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
