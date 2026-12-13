"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AGENT_APPS } from "@/app/lib/agent/apps";
import { AppTile, FoursightTile } from "@/app/components/agents/AppTile";
import { ThemeSwitch } from "@/app/components/theme/ThemeToggle";
import { cn } from "@/app/lib/utils";
import { COLUMNS, DISCLAIMER, TAGLINE } from "./links";
import { Brand, Credit, FLink, MarketLine } from "./parts";

const year = new Date().getFullYear();

/**
 * Desktop footer: a card that brings the AI apps forward, then the brand and three link
 * columns, then the legal line with the theme switch. `agents` is false on the agents pages
 * themselves, where the card would only repeat the page.
 */
export function DesktopFooter({ landing, agents }: { landing: boolean; agents: boolean }) {
  const lead = AGENT_APPS.slice(0, 4);
  return (
    <div className={cn("pt-14", !landing && "border-t border-border")}>
      {agents && (
        <Link
          href="/agents"
          className="group mb-14 flex items-center gap-8 rounded-[24px] border border-border bg-muted/40 p-8 transition-colors hover:bg-muted/70"
        >
          <span className="flex shrink-0 items-center">
            <FoursightTile size={52} className="relative z-10" />
            {lead.map((a, i) => (
              <AppTile key={a.name} app={a} size={52} className="-ml-3 ring-4 ring-background" style={{ zIndex: 9 - i }} />
            ))}
          </span>
          <span className="flex-1">
            <span className="block font-display text-[22px] font-semibold tracking-tight text-foreground">Your AI can trade here too</span>
            <span className="mt-1 block text-[15px] text-muted-foreground">
              Connect Claude, ChatGPT, Cursor and more to your practice account.
            </span>
          </span>
          <span className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-foreground px-5 text-[14px] font-medium text-background">
            For agents <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      )}

      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-5 flex flex-col gap-4">
          <Brand />
          <p className="max-w-xs text-[15px] leading-relaxed text-muted-foreground">{TAGLINE}</p>
          <MarketLine />
        </div>
        <nav aria-label="Footer" className="col-span-7 grid grid-cols-3 gap-8">
          {COLUMNS.map((c) => (
            <div key={c.title}>
              <h2 className="text-[13px] font-medium text-foreground">{c.title}</h2>
              <ul className="mt-4 flex flex-col gap-3 text-[14px]">
                {c.links.map((l) => (
                  <li key={l.label}>
                    <FLink link={l} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="flex items-center justify-between gap-6 mt-12 border-t border-border py-6 text-[13px] text-muted-foreground">
        <p>
          © {year} Foursight · <Credit />
        </p>
        <p className="flex-1 text-center">{DISCLAIMER} Prices from NSE market data.</p>
        <ThemeSwitch />
      </div>
    </div>
  );
}
