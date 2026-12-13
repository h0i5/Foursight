"use client";
import Link from "next/link";
import { HoverArrow } from "@/app/components/ds/HoverArrow";
import { track } from "@/app/lib/analytics";
import { AGENT_APPS } from "@/app/lib/agent/apps";
import { AppTile, FoursightTile } from "@/app/components/agents/AppTile";
import { ThemeSwitch } from "@/app/components/theme/ThemeToggle";
import { cn } from "@/app/lib/utils";
import { COLUMNS, DISCLAIMER, LEGAL } from "./links";
import { Credit, FLink, MarketLine } from "./parts";

const year = new Date().getFullYear();

/**
 * Desktop footer: a card that brings the AI apps forward, one row of links with the market
 * status, the name large and cropped, then the legal line with the theme switch. `agents` is false on the agents pages
 * themselves, where the card would only repeat the page.
 */
export function DesktopFooter({ landing, agents }: { landing: boolean; agents: boolean }) {
  const lead = AGENT_APPS.slice(0, 4);
  return (
    <div className={cn("pt-14", !landing && "border-t border-border")}>
      {agents && (
        <Link
          href="/agents"
          onClick={() => track("cta-click", { place: "footer", target: "agents" })}
          className="group mb-10 flex items-center gap-8 rounded-[24px] border border-border bg-muted/40 p-8 transition-colors hover:border-foreground/20"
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
            For agents <HoverArrow />
          </span>
        </Link>
      )}

      <div className="flex items-center justify-between gap-6">
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[14px]">
          {COLUMNS.flatMap((c) => c.links)
            .filter((l) => l.label !== "Full docs" && l.label !== "Report a bug")
            .map((l) => (
              <FLink key={l.label} link={l} />
            ))}
        </nav>
        {/* Fixed width and left-aligned: the status arrives after mount and only grows rightward. */}
        <MarketLine className="w-[276px] shrink-0" />
      </div>

      {/* The name, large and cropped by the bottom edge. Fixed height, so it never moves. */}
      <div aria-hidden className="footer-wordmark-box mt-10 h-[150px] overflow-hidden select-none">
        <p className="footer-wordmark font-display font-semibold leading-[0.8] tracking-[-0.045em]">Foursight</p>
      </div>

      <div className="flex items-center justify-between gap-6 border-t border-border py-6 text-[13px] text-muted-foreground">
        <p>
          © {year} Foursight · <Credit />
          {LEGAL.map((l) => (
            <span key={l.href}>
              {" · "}
              <FLink link={l} />
            </span>
          ))}
        </p>
        <p>{DISCLAIMER}</p>
        <ThemeSwitch />
      </div>
    </div>
  );
}
