"use client";
// PREVIEW ONLY (readme-shots/footer-rethink): three footer directions, picked with ?footer=a|b|c.
import { useEffect, useState } from "react";
import Link from "next/link";
import { HoverArrow } from "@/app/components/ds/HoverArrow";
import { AGENT_APPS } from "@/app/lib/agent/apps";
import { AppTile } from "@/app/components/agents/AppTile";
import { ThemeSwitch } from "@/app/components/theme/ThemeToggle";
import { getIndexYear } from "@/app/lib/indices";
import { cn } from "@/app/lib/utils";
import { COLUMNS, DISCLAIMER, LEGAL, TAGLINE } from "./links";
import { Brand, Credit, FLink, MarketLine } from "./parts";

const year = new Date().getFullYear();
export type Variant = "a" | "b" | "c";

/* ─── Shared pieces ─────────────────────────────────────────────────── */

/** Four app tiles stacked like avatars, then "+5": the agents card folded into one line. */
function AgentStack({ size = 26 }: { size?: number }) {
  const shown = AGENT_APPS.slice(0, 4);
  return (
    <Link href="/agents" className="group mt-4 inline-flex items-center gap-2.5">
      <span className="flex items-center">
        {shown.map((a, i) => (
          <AppTile
            key={a.name}
            app={a}
            size={size}
            className={cn(i > 0 && "-ml-1.5")}
            style={{ zIndex: shown.length - i, boxShadow: "0 0 0 1px rgb(var(--border)), 0 0 0 3px rgb(var(--background))" }}
          />
        ))}
      </span>
      <span className="text-[13px] text-muted-foreground transition-colors group-hover:text-foreground">+{AGENT_APPS.length - shown.length}</span>
    </Link>
  );
}

/** The three titled link columns. The Agents one ends with the stacked app tiles. */
function Columns({ className, phone }: { className?: string; phone?: boolean }) {
  return (
    <nav aria-label="Footer" className={cn("grid grid-cols-3 gap-x-6", className)}>
      {COLUMNS.map((c) => (
        <div key={c.title}>
          <h2 className="text-[13px] font-medium text-foreground">{c.title}</h2>
          <ul className={cn("mt-3 flex flex-col", phone ? "text-[15px]" : "gap-2.5 text-[14px]")}>
            {c.links.map((l) => (
              <li key={l.label}>
                <FLink link={l} className={phone ? "flex h-11 items-center" : undefined} />
              </li>
            ))}
          </ul>
          {c.title === "Agents" && !phone && <AgentStack />}
        </div>
      ))}
    </nav>
  );
}

function BrandBlock({ className }: { className?: string }) {
  return (
    <div className={className}>
      <Brand size={30} />
      <p className="mt-3 max-w-[30ch] text-[15px] text-muted-foreground">{TAGLINE}</p>
      <MarketLine className="mt-3 w-[276px]" />
    </div>
  );
}

function LegalLine({ short }: { short?: boolean }) {
  return (
    <p>
      © {year}
      {!short && " Foursight"} · <Credit />
      {LEGAL.map((l) => (
        <span key={l.href}>
          {" · "}
          <FLink link={l} />
        </span>
      ))}
    </p>
  );
}

function LegalRow() {
  return (
    <div className="flex items-center justify-between gap-6 py-6 text-[13px] text-muted-foreground">
      <LegalLine />
      <p>{DISCLAIMER}</p>
      <ThemeSwitch />
    </div>
  );
}

function PhoneAgentsRow() {
  const shown = AGENT_APPS.slice(0, 4);
  return (
    <Link href="/agents" className="mt-8 flex items-center justify-between gap-3 border-y border-border py-4">
      <span className="flex min-w-0 items-center">
        {shown.map((a, i) => (
          <AppTile
            key={a.name}
            app={a}
            size={30}
            className={cn(i > 0 && "-ml-2")}
            style={{ zIndex: shown.length - i, boxShadow: "0 0 0 1px rgb(var(--border)), 0 0 0 3px rgb(var(--background))" }}
          />
        ))}
        <span className="ml-2 text-[13px] text-muted-foreground">+{AGENT_APPS.length - shown.length}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-[14px] font-medium text-foreground">
        For agents <HoverArrow />
      </span>
    </Link>
  );
}

function PhoneLegal() {
  return (
    <>
      <div className="mt-8 flex items-center justify-between gap-4 text-[13px] text-muted-foreground">
        <LegalLine short />
        <ThemeSwitch />
      </div>
      <p className="mt-3 text-[12px] text-muted-foreground">{DISCLAIMER}</p>
    </>
  );
}

/* ─── B: the year of Nifty 50 as closing bars ───────────────────────── */

/** The last year of Nifty 50 closes as thin teal bars rising from the footer's floor. */
function ClosingBars({ bars, height }: { bars: number; height: number }) {
  const [closes, setCloses] = useState<number[] | null>(null);
  useEffect(() => {
    let live = true;
    getIndexYear("NIFTY").then((p) => live && setCloses(p.map((x) => x[1])));
    return () => {
      live = false;
    };
  }, []);

  // Sample the year down to `bars` bars, each the mean of its slice.
  const values: number[] = [];
  if (closes && closes.length) {
    for (let i = 0; i < bars; i++) {
      const from = Math.floor((i * closes.length) / bars);
      const to = Math.max(from + 1, Math.floor(((i + 1) * closes.length) / bars));
      const s = closes.slice(from, to);
      values.push(s.reduce((t, v) => t + v, 0) / s.length);
    }
  }
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const first = closes?.[0] ?? 0;
  const last = closes?.[closes.length - 1] ?? 0;
  const pct = first ? ((last - first) / first) * 100 : 0;

  return (
    <div className="relative" style={{ height }}>
      <p className={cn("absolute left-0 top-0 text-[12px] text-muted-foreground transition-opacity", !values.length && "opacity-0")}>
        Nifty 50, past year{" "}
        <span className={cn("num", pct >= 0 ? "text-positive" : "text-negative")}>
          {pct >= 0 ? "+" : ""}
          {pct.toFixed(1)}%
        </span>
      </p>
      <div aria-hidden className={cn("absolute inset-x-0 bottom-0 flex items-end gap-[3px] transition-opacity duration-500", values.length ? "opacity-100" : "opacity-0")} style={{ height: height - 28 }}>
        {values.map((v, i) => (
          <span
            key={i}
            className="flex-1 rounded-t-[3px]"
            style={{
              height: `${22 + ((v - lo) / (hi - lo || 1)) * 78}%`,
              background: "linear-gradient(to bottom, rgb(var(--brand) / 0.9), rgb(var(--brand) / 0.12))",
            }}
          />
        ))}
      </div>
    </div>
  );
}

/* ─── C: the name whole and centred, in a hairline grid ─────────────── */

/** A small plus where two hairlines cross. */
function Cross({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("pointer-events-none absolute size-[9px] -translate-x-1/2 -translate-y-1/2", className)}>
      <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-foreground/40" />
      <span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-foreground/40" />
    </span>
  );
}

function Wordmark() {
  return (
    <div aria-hidden className="footer-wordmark-box select-none py-8 text-center">
      <p className="footer-wordmark-whole font-display font-semibold leading-[0.9] tracking-[-0.045em]">Foursight</p>
    </div>
  );
}

/* ─── Desktop ───────────────────────────────────────────────────────── */

export function DesktopRethink({ variant, landing }: { variant: Variant; landing: boolean }) {
  if (variant === "c") {
    return (
      <div className={cn("pt-14", !landing && "border-t border-border")}>
        <div className="relative grid grid-cols-12 border border-border">
          <Cross className="left-0 top-0" />
          <Cross className="left-full top-0" />
          <Cross className="left-0 top-full" />
          <Cross className="left-full top-full" />
          <Cross className="left-[41.6667%] top-0" />
          <Cross className="left-[41.6667%] top-full" />
          <BrandBlock className="col-span-5 border-r border-border p-8" />
          <Columns className="col-span-7 p-8" />
        </div>
        <div className="relative border-x border-b border-border">
          <Cross className="left-0 top-full" />
          <Cross className="left-full top-full" />
          <Wordmark />
        </div>
        <LegalRow />
      </div>
    );
  }
  return (
    <div className={cn("pt-14", !landing && "border-t border-border")}>
      <div className="grid grid-cols-12 gap-8 pb-14">
        <BrandBlock className="col-span-5" />
        <Columns className="col-span-7" />
      </div>
      {variant === "b" && <ClosingBars bars={96} height={168} />}
      <div className="border-t border-border">
        <LegalRow />
      </div>
    </div>
  );
}

/* ─── Phone (signed out only, as today) ─────────────────────────────── */

export function PhoneRethink({ variant, landing }: { variant: Variant; landing: boolean }) {
  return (
    <div className={cn("pt-10 pb-8", !landing && "border-t border-border")}>
      <Brand size={26} />
      <p className="mt-3 text-[15px] text-muted-foreground">{TAGLINE}</p>
      <MarketLine className="mt-2" />
      <PhoneAgentsRow />
      <Columns phone className="mt-6 gap-x-4" />
      {variant === "b" && (
        <div className="mt-8">
          <ClosingBars bars={40} height={112} />
        </div>
      )}
      {variant === "c" && (
        <div className="mt-8 border-y border-border">
          <Wordmark />
        </div>
      )}
      <PhoneLegal />
    </div>
  );
}
