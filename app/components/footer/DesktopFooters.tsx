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
 * A: "Ledger". Brand on the left, three link columns on the right, a row of the AI apps that
 * can trade here, then the legal line with the theme switch. Hairlines between rows, no boxes.
 */
export function FooterLedger({ landing }: { landing: boolean }) {
  return (
    <div className={cn("pt-14 pb-10", !landing && "border-t border-border")}>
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

      <Link
        href="/agents"
        className="group mt-12 flex items-center gap-5 border-y border-border py-5 text-[14px] text-muted-foreground"
      >
        <span className="shrink-0">Trade from your AI app</span>
        <span className="flex flex-1 items-center gap-2.5">
          {AGENT_APPS.map((a) => (
            <AppTile key={a.name} app={a} size={32} />
          ))}
        </span>
        <span className="flex items-center gap-1.5 font-medium text-foreground transition-colors group-hover:text-brand">
          For agents <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </Link>

      <div className="mt-6 flex items-center justify-between gap-6 text-[13px] text-muted-foreground">
        <p>
          © {year} Foursight · <Credit />
        </p>
        <p className="flex-1 text-center">{DISCLAIMER} Prices from NSE market data.</p>
        <ThemeSwitch />
      </div>
    </div>
  );
}

/**
 * B: "Wordmark". One card that brings the AI apps forward, the links in a single row, and the
 * name set large and cropped at the bottom of the page, in the brand's teal.
 */
export function FooterWordmark({ landing }: { landing: boolean }) {
  const lead = AGENT_APPS.slice(0, 4);
  return (
    <div className={cn("pt-14", !landing && "border-t border-border")}>
      <Link
        href="/agents"
        className="group flex items-center gap-8 rounded-[24px] border border-border bg-muted/40 p-8 transition-colors hover:bg-muted/70"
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

      <div className="mt-10 flex items-center justify-between gap-6">
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[14px]">
          {COLUMNS.flatMap((c) => c.links)
            .filter((l) => l.label !== "Full docs" && l.label !== "Report a bug")
            .map((l) => (
              <FLink key={l.label} link={l} />
            ))}
        </nav>
        <MarketLine className="shrink-0" />
      </div>

      {/* The name, large and cropped by the bottom edge. Fixed height, so it never moves. */}
      <div aria-hidden className="footer-wordmark-box mt-10 h-[150px] overflow-hidden select-none">
        <p className="footer-wordmark font-display font-semibold leading-[0.8] tracking-[-0.045em]">Foursight</p>
      </div>

      <div className="flex items-center justify-between gap-6 border-t border-border py-6 text-[13px] text-muted-foreground">
        <p>
          © {year} Foursight · <Credit />
        </p>
        <p>{DISCLAIMER}</p>
        <ThemeSwitch />
      </div>
    </div>
  );
}
