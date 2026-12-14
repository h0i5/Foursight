"use client";
import Link from "next/link";
import { HoverArrow } from "@/app/components/ds/HoverArrow";
import { track } from "@/app/lib/analytics";
import { AGENT_APPS } from "@/app/lib/agent/apps";
import { AppTile } from "@/app/components/agents/AppTile";
import { ThemeSwitch } from "@/app/components/theme/ThemeToggle";
import { SignedOut } from "@/app/components/auth/AuthState";
import { cn } from "@/app/lib/utils";
import { COLUMNS, DISCLAIMER, LEGAL, TAGLINE } from "./links";
import { Brand, Credit, FLink, MarketLine } from "./parts";
import { ClosingBars } from "./ClosingBars";

const year = new Date().getFullYear();

/**
 * Phone footer: the full footer, stacked, for visitors who aren't signed in. Signed in, the tab bar
 * is the navigation and these links live in Settings, so app screens end with the content.
 */
export function PhoneFooter({ landing }: { landing: boolean }) {
  const shown = AGENT_APPS.slice(0, 4);
  return (
    <SignedOut>
      <div className={cn("pt-10 pb-8", !landing && "border-t border-border")}>
        <Brand size={26} />
        <p className="mt-3 text-[15px] text-muted-foreground">{TAGLINE}</p>
        <MarketLine className="mt-2" />

        <Link href="/agents" onClick={() => track("cta-click", { place: "footer", target: "agents" })} className="mt-8 flex items-center justify-between gap-3 border-y border-border py-4">
          {/* Four logos stacked like avatars, so the label always fits on one line, even at 320px. */}
          <span className="flex min-w-0 items-center">
            {shown.map((a, i) => (
              <AppTile
                key={a.name}
                app={a}
                size={30}
                className={cn(i > 0 && "-ml-2")}
                // The hairline, then a gap in the page colour, so each tile reads as its own over the one behind.
                style={{ zIndex: shown.length - i, boxShadow: "0 0 0 1px rgb(var(--border)), 0 0 0 3px rgb(var(--background))" }}
              />
            ))}
            <span className="ml-2 text-[13px] text-muted-foreground">+{AGENT_APPS.length - shown.length}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-[14px] font-medium text-foreground">
            For agents <HoverArrow />
          </span>
        </Link>

        <nav aria-label="Footer" className="mt-6 grid grid-cols-3 gap-x-4">
          {COLUMNS.map((c) => (
            <div key={c.title}>
              <h2 className="text-[13px] font-medium text-foreground">{c.title}</h2>
              <ul className="mt-3 flex flex-col text-[15px]">
                {c.links.map((l) => (
                  <li key={l.label}>
                    {/* 44px rows, so every link is an easy tap. */}
                    <FLink link={l} className="flex h-11 items-center" />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="mt-8">
          <ClosingBars bars={40} height={112} />
        </div>

        <div className="mt-8 flex items-center justify-between gap-4">
          <p className="text-[13px] text-muted-foreground">
            © {year} · <Credit />
            {LEGAL.map((l) => (
              <span key={l.href}>
                {" · "}
                <FLink link={l} />
              </span>
            ))}
          </p>
          <ThemeSwitch />
        </div>
        <p className="mt-3 text-[12px] text-muted-foreground">{DISCLAIMER} Prices from NSE market data.</p>
      </div>
    </SignedOut>
  );
}
