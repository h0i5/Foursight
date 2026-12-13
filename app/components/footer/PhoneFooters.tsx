"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AGENT_APPS } from "@/app/lib/agent/apps";
import { AppTile } from "@/app/components/agents/AppTile";
import { ThemeSwitch } from "@/app/components/theme/ThemeToggle";
import { SignedOut } from "@/app/components/auth/AuthState";
import { cn } from "@/app/lib/utils";
import { COLUMNS, DISCLAIMER, TAGLINE } from "./links";
import { Brand, Credit, FLink, MarketLine } from "./parts";

const year = new Date().getFullYear();

/**
 * Phone A: the full footer, stacked, for visitors who aren't signed in. Signed in, the tab bar
 * is the navigation and these links live in Settings, so app screens end with the content.
 */
export function PhoneFull({ landing }: { landing: boolean }) {
  const shown = AGENT_APPS.slice(0, 6);
  return (
    <SignedOut>
      <div className={cn("pt-10 pb-8", !landing && "border-t border-border")}>
        <Brand size={26} />
        <p className="mt-3 text-[15px] text-muted-foreground">{TAGLINE}</p>
        <MarketLine className="mt-2" />

        <Link href="/agents" className="mt-8 flex items-center justify-between gap-3 border-y border-border py-4">
          <span className="flex items-center gap-2">
            {shown.map((a) => (
              <AppTile key={a.name} app={a} size={30} />
            ))}
            <span className="ml-1 text-[13px] text-muted-foreground">+{AGENT_APPS.length - shown.length}</span>
          </span>
          <span className="flex items-center gap-1 text-[14px] font-medium text-foreground">
            For agents <ArrowRight className="size-4" />
          </span>
        </Link>

        <nav aria-label="Footer" className="mt-8 grid grid-cols-2 gap-x-6 gap-y-8">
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

        <div className="mt-8 flex items-center justify-between gap-4">
          <p className="text-[13px] text-muted-foreground">
            © {year} · <Credit />
          </p>
          <ThemeSwitch />
        </div>
        <p className="mt-3 text-[12px] text-muted-foreground">{DISCLAIMER} Prices from NSE market data.</p>
      </div>
    </SignedOut>
  );
}

/** Phone B: one small block on every page, signed in or not, like X's footer links. */
export function PhoneCompact({ landing }: { landing: boolean }) {
  const links = COLUMNS.flatMap((c) => c.links).filter((l) => l.label !== "Full docs" && l.label !== "Report a bug");
  return (
    <div className={cn("pt-8 pb-6", !landing && "border-t border-border")}>
      <div className="flex items-center justify-between">
        <Brand size={22} />
        <span className="flex items-center">
          {AGENT_APPS.slice(0, 3).map((a, i) => (
            <AppTile key={a.name} app={a} size={26} className={cn(i > 0 && "-ml-2", "ring-2 ring-background")} style={{ zIndex: 3 - i }} />
          ))}
        </span>
      </div>
      <nav aria-label="Footer" className="mt-4 flex flex-wrap gap-x-4 text-[13px]">
        {links.map((l) => (
          <FLink key={l.label} link={l} className="flex h-9 items-center" />
        ))}
      </nav>
      <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
        © {year} Foursight · <Credit /> · {DISCLAIMER}
      </p>
    </div>
  );
}
