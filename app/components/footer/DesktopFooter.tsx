"use client";
import Link from "next/link";
import { track } from "@/app/lib/analytics";
import { AGENT_APPS } from "@/app/lib/agent/apps";
import { AppTile } from "@/app/components/agents/AppTile";
import { ThemeSwitch } from "@/app/components/theme/ThemeToggle";
import { cn } from "@/app/lib/utils";
import { COLUMNS, DISCLAIMER, LEGAL, TAGLINE } from "./links";
import { Brand, Credit, FLink, MarketLine } from "./parts";
import { ClosingBars } from "./ClosingBars";

const year = new Date().getFullYear();

/** Four app tiles stacked like avatars, then "+5", under the Agents column. */
function AgentStack() {
  const shown = AGENT_APPS.slice(0, 4);
  return (
    <Link
      href="/agents"
      aria-label="For agents"
      onClick={() => track("cta-click", { place: "footer", target: "agents" })}
      className="group mt-4 inline-flex items-center gap-2.5"
    >
      <span className="flex items-center">
        {shown.map((a, i) => (
          <AppTile
            key={a.name}
            app={a}
            size={26}
            className={cn(i > 0 && "-ml-1.5")}
            style={{ zIndex: shown.length - i, boxShadow: "0 0 0 1px rgb(var(--border)), 0 0 0 3px rgb(var(--background))" }}
          />
        ))}
      </span>
      <span className="text-[13px] text-muted-foreground transition-colors group-hover:text-foreground">+{AGENT_APPS.length - shown.length}</span>
    </Link>
  );
}

/**
 * Desktop footer: the name, tagline and market status beside three link columns, then the past
 * year of Nifty 50 as closing bars, then the legal line with the theme switch.
 */
export function DesktopFooter({ landing }: { landing: boolean }) {
  return (
    <div className={cn("pt-14", !landing && "border-t border-border")}>
      <div className="grid grid-cols-12 gap-8 pb-14">
        <div className="col-span-5">
          <Brand size={30} />
          <p className="mt-3 max-w-[30ch] text-[15px] text-muted-foreground">{TAGLINE}</p>
          {/* Fixed width and left-aligned: the status arrives after mount and only grows rightward. */}
          <MarketLine className="mt-3 w-[276px]" />
        </div>
        <nav aria-label="Footer" className="col-span-7 grid grid-cols-3 gap-x-6">
          {COLUMNS.map((c) => (
            <div key={c.title}>
              <h2 className="text-[13px] font-medium text-foreground">{c.title}</h2>
              <ul className="mt-3 flex flex-col gap-2.5 text-[14px]">
                {c.links.map((l) => (
                  <li key={l.label}>
                    <FLink link={l} />
                  </li>
                ))}
              </ul>
              {c.title === "Agents" && <AgentStack />}
            </div>
          ))}
        </nav>
      </div>

      <ClosingBars bars={96} height={168} />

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
