"use client";
import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { getShareholding, type ShareholdingQuarter } from "@/app/lib/api";
import { SkeletonText } from "@/app/components/ds/Skeleton";
import { cn } from "@/app/lib/utils";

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

type Row = { key: string; label: string; short: string; value: number; was: number | null; note?: string; tone: number };

/** Teal, lighter teal, lightest teal, grey: the ring's segments and the rows' dots. */
const DOTS = ["bg-brand", "bg-brand/60", "bg-brand/30", "bg-muted-foreground/25"];
const STROKES = ["rgb(var(--brand))", "rgb(var(--brand) / 0.6)", "rgb(var(--brand) / 0.3)", "rgb(var(--muted-foreground) / 0.25)"];

/** "12.30% of their shares pledged", when any of the promoters' shares are. */
function pledged(q: ShareholdingQuarter) {
  const e = q.encumbered;
  return e != null && Math.round(e * 100) > 0 ? `${e.toFixed(2)}% of their shares pledged` : undefined;
}

function rowsOf(now: ShareholdingQuarter, before: ShareholdingQuarter | undefined): Row[] {
  const was = (v: number | null | undefined) => (v === null || v === undefined ? null : v);
  if (now.fii === null || now.dii === null) {
    return [
      { key: "promoter", label: "Promoters", short: "Promoters", value: now.promoter, was: was(before?.promoter), note: pledged(now), tone: 0 },
      { key: "others", label: "Public", short: "Public", value: now.others, was: before && before.fii === null ? before.others : null, tone: 3 },
    ];
  }
  const full = before && before.fii !== null;
  return [
    { key: "promoter", label: "Promoters", short: "Promoters", value: now.promoter, was: was(before?.promoter), note: pledged(now), tone: 0 },
    { key: "fii", label: "Foreign institutions", short: "FIIs", value: now.fii, was: full && before ? before.fii : null, tone: 1 },
    {
      key: "dii",
      label: "Domestic institutions",
      short: "DIIs",
      value: now.dii,
      was: full && before ? before.dii : null,
      note: now.mf !== null ? `Mutual funds ${now.mf.toFixed(2)}%` : undefined,
      tone: 2,
    },
    { key: "others", label: "Retail and others", short: "Retail and others", value: now.others, was: full && before ? before.others : null, tone: 3 },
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

const RING = 200; // px across
const R = 84; // ring radius, in the 200px box
const W = 14; // ring thickness
const deg = (a: number) => ((a - 90) * Math.PI) / 180;
const at = (r: number, a: number) => `${(100 + r * Math.cos(deg(a))).toFixed(2)} ${(100 + r * Math.sin(deg(a))).toFixed(2)}`;

/** Round-capped segments, clockwise from the top, each the row's share of the whole. */
function Ring({ rows, on, onPick }: { rows: Row[]; on: number | null; onPick: (i: number | null) => void }) {
  const total = rows.reduce((t, r) => t + r.value, 0) || 1;
  const shown = rows.filter((r) => r.value > 0);
  // Round caps reach W/2 past each end: trim them off, plus 3px either side for the gap.
  const cap = ((W / 2 + 3) / R) * (180 / Math.PI);
  let from = 0;
  const biggest = rows.reduce((b, r, i) => (r.value > rows[b].value ? i : b), 0);
  const pick = on ?? biggest;
  return (
    <div className="relative shrink-0" style={{ width: RING, height: RING }}>
      <svg
        viewBox={`0 0 ${RING} ${RING}`}
        width={RING}
        height={RING}
        role="img"
        aria-label={rows.map((r) => `${r.label} ${r.value.toFixed(2)}%`).join(", ")}
      >
        {shown.length === 1 ? (
          <circle cx={100} cy={100} r={R} fill="none" stroke={STROKES[shown[0].tone]} strokeWidth={W} />
        ) : (
          rows.map((r, i) => {
            const a0 = from;
            from += (r.value / total) * 360;
            if (r.value <= 0) return null;
            const s = a0 + cap;
            const e = Math.max(s + 0.01, from - cap);
            return (
              <path
                key={r.key}
                d={`M${at(R, s)}A${R} ${R} 0 ${e - s > 180 ? 1 : 0} 1 ${at(R, e)}`}
                fill="none"
                stroke={STROKES[r.tone]}
                strokeWidth={on === i ? W + 4 : W}
                strokeLinecap="round"
                className="cursor-default transition-[stroke-width] duration-200"
                onPointerEnter={(ev) => ev.pointerType === "mouse" && onPick(i)}
                onPointerLeave={(ev) => ev.pointerType === "mouse" && onPick(null)}
                onClick={() => onPick(on === i ? null : i)}
              />
            );
          })
        )}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center" aria-hidden>
        <span className="text-sm text-muted-foreground">{rows[pick].short}</span>
        <span className="num font-display text-3xl font-semibold tracking-tight">{rows[pick].value.toFixed(2)}%</span>
      </div>
    </div>
  );
}

function Rows({ rows, on, onPick }: { rows: Row[]; on: number | null; onPick: (i: number | null) => void }) {
  return (
    <ul className="w-full min-w-0 flex-1">
      {rows.map((r, i) => (
        <li
          key={r.key}
          onPointerEnter={(ev) => ev.pointerType === "mouse" && onPick(i)}
          onPointerLeave={(ev) => ev.pointerType === "mouse" && onPick(null)}
          onClick={() => onPick(on === i ? null : i)}
          className={cn("flex items-baseline gap-3 py-3 transition-opacity duration-200", on !== null && on !== i && "opacity-50")}
        >
          <span className={cn("h-2.5 w-2.5 shrink-0 self-center rounded-full", DOTS[r.tone])} />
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

/** The ring and the rows: side by side from 640px, the ring above the rows on phones. */
const LAYOUT = "flex flex-col items-center gap-6 sm:flex-row sm:gap-10";

function ShareholdingSkeleton() {
  return (
    <div aria-hidden>
      <div className="flex justify-between pb-3">
        <SkeletonText className="text-sm" bar="w-32" />
        <SkeletonText className="text-sm" bar="w-24" />
      </div>
      <div className={LAYOUT}>
        <div className="grid shrink-0 place-items-center" style={{ width: RING, height: RING }}>
          <span className="block animate-pulse rounded-full border-muted" style={{ width: 2 * R + W, height: 2 * R + W, borderWidth: W }} />
        </div>
        <div className="w-full min-w-0 flex-1">
          {/* Domestic institutions, the third row, has a mutual funds line under it. */}
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex items-center gap-3 py-3">
              <span className="h-2.5 w-2.5 rounded-full bg-muted" />
              <div className="min-w-0 flex-1">
                <SkeletonText bar="w-40" />
                {i === 2 && <SkeletonText className="text-sm" bar="w-28" />}
              </div>
              <SkeletonText bar="w-14" />
            </div>
          ))}
        </div>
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
  return <Loaded now={now} before={before} symbol={symbol} />;
}

function Loaded({ now, before, symbol }: { now: ShareholdingQuarter; before?: ShareholdingQuarter; symbol: string }) {
  const [on, setOn] = useState<number | null>(null);
  const rows = rowsOf(now, before);
  const anyChange = rows.some((r) => r.was !== null);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 pb-3 text-sm text-muted-foreground">
        <span>Quarter ended {quarterEnd(now.date)}</span>
        {anyChange && before && <span>Change since {monthOf(before.date)}</span>}
      </div>
      <div className={LAYOUT}>
        <Ring rows={rows} on={on} onPick={setOn} />
        <Rows rows={rows} on={on} onPick={setOn} />
      </div>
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
