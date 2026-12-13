"use client";
import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { getShareholding, type ShareholdingQuarter } from "@/app/lib/api";
import { SkeletonText } from "@/app/components/ds/Skeleton";
import { cn } from "@/app/lib/utils";

/** "bar": one stacked bar over the rows. "rows": each row has its own bar. Preview only; the build keeps one. */
const LOOK = "bar" as "bar" | "rows";

type State = { available: boolean; quarters: ShareholdingQuarter[] } | null;

/** A stock's shareholding, fetched once per symbol. `wanted` false waits (a tab not opened yet). */
export function useShareholding(symbol: string, wanted = true) {
  const [state, setState] = useState<State>(null);
  useEffect(() => {
    if (!wanted || !symbol) return;
    let live = true;
    getShareholding(symbol)
      .then((d) => live && setState(d))
      .catch(() => live && setState({ available: false, quarters: [] }));
    return () => {
      live = false;
    };
  }, [symbol, wanted]);
  return state;
}

type Row = { key: string; label: string; value: number; was: number | null; note?: string; tone: string };

/** Teal, lighter teal, lightest teal, grey: the bar's segments and the rows' dots. */
const TONES = ["bg-brand", "bg-brand/60", "bg-brand/30", "bg-muted-foreground/25"];

function rowsOf(now: ShareholdingQuarter, before: ShareholdingQuarter | undefined): Row[] {
  const was = (v: number | null | undefined) => (v === null || v === undefined ? null : v);
  if (now.fii === null || now.dii === null) {
    return [
      { key: "promoter", label: "Promoters", value: now.promoter, was: was(before?.promoter), tone: TONES[0] },
      { key: "others", label: "Public", value: now.others, was: before && before.fii === null ? before.others : null, tone: TONES[3] },
    ];
  }
  const full = before && before.fii !== null;
  return [
    { key: "promoter", label: "Promoters", value: now.promoter, was: was(before?.promoter), tone: TONES[0] },
    { key: "fii", label: "Foreign institutions", value: now.fii, was: full && before ? before.fii : null, tone: TONES[1] },
    {
      key: "dii",
      label: "Domestic institutions",
      value: now.dii,
      was: full && before ? before.dii : null,
      note: now.mf !== null ? `Mutual funds ${now.mf.toFixed(2)}%` : undefined,
      tone: TONES[2],
    },
    { key: "others", label: "Retail and others", value: now.others, was: full && before ? before.others : null, tone: TONES[3] },
  ];
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-09-30" -> "30 Sep 2026". Written out, since en-GB spells September "Sept". */
const quarterEnd = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const monthOf = (d: string) => MONTHS[Number(d.slice(5, 7)) - 1];

/** "+0.42", "−0.35", or "0.00". Points of the whole, not a percent of the old figure. */
function Delta({ now, was }: { now: number; was: number | null }) {
  if (was === null) return <span className="w-14" />;
  const d = Math.round((now - was) * 100) / 100;
  return (
    <span className="num w-14 text-right text-sm text-muted-foreground">
      {d === 0 ? "0.00" : `${d > 0 ? "+" : "−"}${Math.abs(d).toFixed(2)}`}
    </span>
  );
}

function StackedBar({ rows }: { rows: Row[] }) {
  return (
    <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
      {rows.map((r) => (
        <span key={r.key} className={cn("h-full first:rounded-l-full last:rounded-r-full", r.tone)} style={{ width: `${r.value}%` }} />
      ))}
    </div>
  );
}

function BarRows({ rows }: { rows: Row[] }) {
  return (
    <ul className="mt-2">
      {rows.map((r) => (
        <li key={r.key} className="flex items-baseline gap-3 py-3">
          <span className={cn("h-2.5 w-2.5 shrink-0 self-center rounded-full", r.tone)} />
          <div className="min-w-0 flex-1">
            <div className="truncate">{r.label}</div>
            {r.note && <div className="text-sm text-muted-foreground">{r.note}</div>}
          </div>
          <span className="num font-semibold">{r.value.toFixed(2)}%</span>
          <Delta now={r.value} was={r.was} />
        </li>
      ))}
    </ul>
  );
}

function TrackRows({ rows }: { rows: Row[] }) {
  return (
    <ul>
      {rows.map((r) => (
        <li key={r.key} className="py-3.5">
          <div className="flex items-baseline gap-3">
            <div className="min-w-0 flex-1 truncate">{r.label}</div>
            <span className="num font-semibold">{r.value.toFixed(2)}%</span>
            <Delta now={r.value} was={r.was} />
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-muted" aria-hidden>
            <div className="h-full rounded-full bg-brand" style={{ width: `${r.value}%` }} />
          </div>
          {r.note && <div className="mt-1.5 text-sm text-muted-foreground">{r.note}</div>}
        </li>
      ))}
    </ul>
  );
}

function ShareholdingSkeleton() {
  return (
    <div aria-hidden>
      <div className="flex justify-between pb-3">
        <SkeletonText className="text-sm" bar="w-32" />
        <SkeletonText className="text-sm" bar="w-24" />
      </div>
      <div className="h-2.5 rounded-full bg-muted animate-pulse" />
      <div className="mt-2">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 py-3">
            <span className="h-2.5 w-2.5 rounded-full bg-muted" />
            <SkeletonText className="flex-1" bar="w-40" />
            <SkeletonText bar="w-14" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Who owns the company at the latest quarter's end, and how that moved since the quarter before. */
export function ShareholdingView({ state, symbol }: { state: State; symbol: string }) {
  if (!state) return <ShareholdingSkeleton />;
  if (!state.available) return <p className="py-6 text-muted-foreground">Shareholding isn&apos;t loading right now.</p>;
  const [now, before] = state.quarters;
  if (!now) return <p className="py-6 text-muted-foreground">No shareholding pattern on NSE yet.</p>;
  const rows = rowsOf(now, before);
  const anyChange = rows.some((r) => r.was !== null);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 pb-3 text-sm text-muted-foreground">
        <span>Quarter ended {quarterEnd(now.date)}</span>
        {anyChange && before && <span>Change since {monthOf(before.date)}</span>}
      </div>
      {LOOK === "bar" ? (
        <>
          <StackedBar rows={rows} />
          <BarRows rows={rows} />
        </>
      ) : (
        <TrackRows rows={rows} />
      )}
      <a
        href={`https://www.nseindia.com/companies-listing/corporate-filings-shareholding-pattern?symbol=${encodeURIComponent(symbol)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
      >
        Past quarters on NSE <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
      </a>
    </div>
  );
}
