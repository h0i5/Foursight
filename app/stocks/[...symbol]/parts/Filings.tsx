"use client";
import { useEffect, useState } from "react";
import { track } from "@/app/lib/analytics";
import {
  ArrowUpRight,
  BadgeCheck,
  Briefcase,
  ChartColumn,
  ChartPie,
  Coins,
  FileText,
  Layers,
  type LucideIcon,
  MessageCircleQuestion,
  Mic,
  Newspaper,
  Presentation,
  RefreshCcw,
  ShieldCheck,
  UserRound,
  Users,
  Vote,
} from "lucide-react";
import { getFilings, type Filing } from "@/app/lib/api";
import { SkeletonText } from "@/app/components/ds/Skeleton";
import { cn } from "@/app/lib/utils";

/** How many filings the tab asks for (the server's most). */
export const FILINGS_LIMIT = 20;
/** Rows the skeleton shows while they load. */
const SKELETON_ROWS = 6;

type State = { available: boolean; filings: Filing[] } | null;

/** A stock's filings, fetched once per symbol. `wanted` false waits (a tab not opened yet). */
export function useFilings(symbol: string, wanted = true, limit = FILINGS_LIMIT) {
  const [state, setState] = useState<State>(null);
  useEffect(() => {
    if (!wanted || !symbol) return;
    let live = true;
    getFilings(symbol, limit)
      .then((d) => live && setState(d))
      .catch(() => {
        track("filings-error");
        if (live) setState({ available: false, filings: [] });
      });
    return () => {
      live = false;
    };
  }, [symbol, wanted, limit]);
  return state;
}

const IST = "Asia/Kolkata";
const istDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: IST });
const istYear = (d: Date) => d.toLocaleDateString("en-IN", { timeZone: IST, year: "numeric" });

/** "Today, 6:30 PM", "Yesterday", "10 Dec", or "10 Dec 2025" for another year. */
export function filedWhen(iso: string, now = new Date()) {
  const t = new Date(iso);
  if (istDay(t) === istDay(now)) return `Today, ${t.toLocaleTimeString("en-IN", { timeZone: IST, hour: "numeric", minute: "2-digit" }).toUpperCase()}`;
  if (istDay(t) === istDay(new Date(now.getTime() - 86_400_000))) return "Yesterday";
  return t.toLocaleDateString("en-GB", { timeZone: IST, day: "numeric", month: "short", ...(istYear(t) === istYear(now) ? {} : { year: "numeric" }) });
}

/** The month a filing falls in, as its group's heading: "December", or "December 2025" for another year. */
export function monthOf(iso: string, now = new Date()) {
  const t = new Date(iso);
  return t.toLocaleDateString("en-GB", { timeZone: IST, month: "long", ...(istYear(t) === istYear(now) ? {} : { year: "numeric" }) });
}

/** One icon per kind of filing (the labels the server gives), so a list reads at a glance.
 *  The only place these icons are chosen, so a new icon set means changing this map. */
export const ICONS: Record<string, LucideIcon> = {
  Results: ChartColumn,
  "Board meeting": Users,
  "Board meeting outcome": Users,
  "Investor call": Mic,
  "Investor presentation": Presentation,
  "Management change": UserRound,
  Dividend: Coins,
  "Press release": Newspaper,
  "Shareholder meeting": Vote,
  "Credit rating": ShieldCheck,
  Acquisition: Briefcase,
  "Order win": BadgeCheck,
  "Employee shares": Layers,
  Allotment: Layers,
  Buyback: RefreshCcw,
  Clarification: MessageCircleQuestion,
  "Shareholding disclosure": ChartPie,
};

/** One filing: an icon for its kind, the kind and date, then what it says. Opens the filing on NSE. */
function FilingRow({ f }: { f: Filing }) {
  const Icon = ICONS[f.category] ?? FileText;
  const body = (
    <>
      <span className="mt-0.5 h-10 w-10 shrink-0 grid place-items-center rounded-full bg-muted">
        <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-3">
          <span className="font-semibold truncate">{f.category}</span>
          <span className="ml-auto shrink-0 text-sm text-muted-foreground">{filedWhen(f.time)}</span>
        </div>
        {f.summary && <p className="mt-0.5 text-sm text-muted-foreground leading-snug line-clamp-2">{f.summary}</p>}
      </div>
    </>
  );
  const cls = "flex gap-3 py-3 row-bleed";
  return f.url ? (
    <a href={f.url} target="_blank" rel="noopener noreferrer" className={cn(cls, "row-hover")} onClick={() => track("filing-click")}>
      {body}
    </a>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function FilingSkeleton() {
  return (
    <div aria-hidden className="flex gap-3 py-3">
      <span className="mt-0.5 h-10 w-10 shrink-0 rounded-full bg-muted animate-pulse" />
      <div className="min-w-0 flex-1">
        <div className="flex justify-between">
          <SkeletonText className="font-semibold" bar="w-28" />
          <SkeletonText className="text-sm" bar="w-12" />
        </div>
        <SkeletonText className="mt-0.5 text-sm leading-snug" bar="w-full" />
        <SkeletonText className="text-sm leading-snug" bar="w-2/3" />
      </div>
    </div>
  );
}

const MONTH = "pb-1 text-sm font-medium text-muted-foreground";

/** The list, grouped by month, with its loading and empty states and a way to the rest on NSE. */
export function FilingsList({ state, symbol }: { state: State; symbol: string }) {
  if (!state) {
    return (
      <div>
        <SkeletonText className={cn("pt-1", MONTH)} bar="w-20" />
        {Array.from({ length: SKELETON_ROWS }, (_, i) => (
          <FilingSkeleton key={i} />
        ))}
      </div>
    );
  }
  if (!state.available) return <p className="py-6 text-muted-foreground">Filings aren&apos;t loading right now.</p>;
  if (state.filings.length === 0) return <p className="py-6 text-muted-foreground">No filings in the past four months.</p>;

  const groups: { month: string; rows: Filing[] }[] = [];
  for (const f of state.filings) {
    const month = monthOf(f.time);
    if (groups.at(-1)?.month === month) groups.at(-1)!.rows.push(f);
    else groups.push({ month, rows: [f] });
  }
  return (
    <div>
      {groups.map((g) => (
        <section key={g.month} aria-label={g.month} className="pt-6 first:pt-1">
          <h3 className={MONTH}>{g.month}</h3>
          {g.rows.map((f) => (
            <FilingRow key={f.id} f={f} />
          ))}
        </section>
      ))}
      <a
        href={`https://www.nseindia.com/get-quotes/equity?symbol=${encodeURIComponent(symbol)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
      >
        All filings on NSE <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
      </a>
    </div>
  );
}
