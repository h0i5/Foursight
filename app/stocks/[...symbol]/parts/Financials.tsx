"use client";
import { useEffect, useState } from "react";
import { getFinancials, type CorporateAction, type FinancialQuarter, type Financials } from "@/app/lib/api";
import { Section } from "@/app/components/ds/Section";
import { Segmented } from "@/app/components/ds/Segmented";
import { SkeletonText } from "@/app/components/ds/Skeleton";
import { cn } from "@/app/lib/utils";

type State = Financials | null;
type Metric = "revenue" | "profit" | "eps";

/** Rows the corporate actions skeleton shows while they load. */
const SKELETON_ACTIONS = 4;
/** Bars the chart's skeleton shows: as many quarters as the server sends at most. */
const SKELETON_BARS = 5;
/** Bar area height in px, and the room above it for the tallest bar's label. */
const BARS = 128;
const LABEL = 22;

/** A stock's results and corporate actions, fetched once per symbol. `wanted` false waits (a tab not opened yet). */
export function useFinancials(symbol: string, wanted = true) {
  const [state, setState] = useState<State>(null);
  useEffect(() => {
    if (!wanted || !symbol) return;
    let live = true;
    getFinancials(symbol)
      .then((d) => live && setState(d))
      .catch(() => live && setState({ available: false, basis: null, quarters: [], actions: [] }));
    return () => {
      live = false;
    };
  }, [symbol, wanted]);
  return state;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-09-30" -> "Sep '26". */
const quarterLabel = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]} '${d.slice(2, 4)}`;
/** "2026-11-03" -> "3 Nov 2026". Written out, since en-GB spells September "Sept". */
const longDate = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const dayNumber = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))) / 86_400_000;
const todayIST = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

const inr0 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const minus = (n: number, s: string) => (n < 0 ? "−" + s : s);
/** 49,244 crore and EPS 18.92, as the bars' labels. */
const valueLabel = (m: Metric, v: number) => minus(v, (m === "eps" ? inr2 : inr0).format(Math.abs(v)));
/** ₹26, ₹0.50 */
const amountLabel = (v: number) => "₹" + (Number.isInteger(v) ? inr0 : inr2).format(v);

const UNIT: Record<Metric, string> = { revenue: "₹ crore", profit: "₹ crore", eps: "₹ a share" };

/** The latest quarter against the same quarter a year before: "+12.4% from Sep '25". */
function yearOnYear(quarters: FinancialQuarter[], m: Metric) {
  const [now, , , , then] = quarters;
  if (!now || !then) return null;
  const gap = dayNumber(now.end) - dayNumber(then.end);
  if (gap < 350 || gap > 380) return null;
  const a = now[m];
  const b = then[m];
  if (a === null || b === null || b <= 0) return null;
  const d = Math.round(((a - b) / b) * 1000) / 10;
  return `${d > 0 ? "+" : d < 0 ? "−" : ""}${Math.abs(d).toFixed(1)}% from ${quarterLabel(then.end)}`;
}

/** Bars for the quarters, oldest on the left, each with its value above and quarter below. */
function Bars({ quarters, metric }: { quarters: FinancialQuarter[]; metric: Metric }) {
  const rows = [...quarters].reverse();
  const values = rows.map((q) => q[metric]);
  const known = values.filter((v): v is number => v !== null);
  const max = Math.max(0, ...known);
  const min = Math.min(0, ...known);
  const span = max - min || 1;
  // Where zero sits, from the top of the bar area: the bottom unless something is below zero.
  const zero = LABEL + (max / span) * BARS;
  return (
    <div className="flex gap-2 sm:gap-4">
      {rows.map((q, i) => {
        const v = values[i];
        const latest = i === rows.length - 1;
        const h = v === null ? 0 : Math.max(2, (Math.abs(v) / span) * BARS);
        const top = v === null ? zero : v >= 0 ? zero - h : zero;
        return (
          <div key={q.end} className="min-w-0 flex-1">
            <div className="relative" style={{ height: LABEL + BARS }}>
              {min < 0 && <span aria-hidden className="absolute -inset-x-1 h-px bg-border sm:-inset-x-2" style={{ top: zero }} />}
              {v !== null && (
                <span
                  aria-hidden
                  className={cn(
                    "absolute inset-x-0 mx-auto w-full max-w-12",
                    v >= 0 ? "rounded-t-md" : "rounded-b-md",
                    latest ? "bg-brand" : "bg-brand/30"
                  )}
                  style={{ top, height: h }}
                />
              )}
              <span
                className={cn("num absolute inset-x-0 text-center text-xs leading-5 whitespace-nowrap", latest ? "font-semibold" : "text-muted-foreground")}
                // Above a bar going up; above the zero line for one going down.
                style={{ top: (v !== null && v >= 0 ? top : zero) - 20 - 2 }}
              >
                {v === null ? "–" : valueLabel(metric, v)}
              </span>
            </div>
            <div className={cn("mt-2 text-center text-xs leading-5 whitespace-nowrap", latest ? "font-semibold" : "text-muted-foreground")}>{quarterLabel(q.end)}</div>
          </div>
        );
      })}
    </div>
  );
}

function BarsSkeleton() {
  return (
    <div aria-hidden className="flex gap-2 sm:gap-4">
      {Array.from({ length: SKELETON_BARS }, (_, i) => (
        <div key={i} className="min-w-0 flex-1">
          <div className="relative" style={{ height: LABEL + BARS }}>
            <span className="absolute inset-x-0 bottom-0 mx-auto w-full max-w-12 rounded-t-md bg-muted animate-pulse" style={{ height: BARS * (0.55 + i * 0.1) }} />
          </div>
          <SkeletonText className="mt-2 text-center text-xs leading-5" bar="w-10" />
        </div>
      ))}
    </div>
  );
}

/** One dividend, split or the like: what and when, and the amount when there is one. */
function ActionRow({ a, today }: { a: CorporateAction; today: string }) {
  const ahead = a.exDate > today;
  return (
    <li className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate">{a.label}</span>
          {ahead && <span className="shrink-0 rounded-full bg-brand/10 px-2 text-xs font-semibold leading-5 text-brand">Upcoming</span>}
        </div>
        <div className="text-sm text-muted-foreground">{longDate(a.exDate)}</div>
      </div>
      {a.amount !== null && <span className="num font-semibold">{amountLabel(a.amount)}</span>}
    </li>
  );
}

function ActionSkeleton() {
  return (
    <div aria-hidden className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <SkeletonText bar="w-36" />
        <SkeletonText className="text-sm" bar="w-24" />
      </div>
      <SkeletonText className="num font-semibold" bar="w-10" />
    </div>
  );
}

const ACTIONS_TITLE = "Dividends and splits";
const NOTE = "mt-3 min-h-5 flex items-baseline justify-between gap-3 text-sm leading-5 text-muted-foreground";

/** Quarterly results as bars, with the year-on-year change, then dividends and splits. */
export function FinancialsView({ state }: { state: State }) {
  const [metric, setMetric] = useState<Metric>("revenue");
  if (state && !state.available) return <p className="py-6 text-muted-foreground">Financials aren&apos;t loading right now.</p>;
  if (state && !state.quarters.length && !state.actions.length) return <p className="py-6 text-muted-foreground">No financials on NSE yet.</p>;

  const quarters = state?.quarters ?? [];
  const hasEps = quarters.some((q) => q.eps !== null);
  const shown: Metric = metric === "eps" && !hasEps ? "revenue" : metric;
  const options: { value: Metric; label: string }[] = [
    { value: "revenue", label: "Revenue" },
    { value: "profit", label: "Profit" },
    ...(hasEps || !state ? [{ value: "eps" as const, label: "EPS" }] : []),
  ];
  const change = yearOnYear(quarters, shown);
  const basis = state?.basis === "consolidated" ? "Consolidated" : state?.basis === "standalone" ? "Standalone" : null;
  const today = todayIST();

  return (
    <div className="flex flex-col gap-14">
      {(!state || quarters.length > 0) && (
        <div>
          <div className="mb-5 flex items-center justify-between gap-3">
            <Segmented look="solid" label="Show" value={shown} onChange={setMetric} options={options} />
            <span className="text-sm text-muted-foreground">{UNIT[shown]}</span>
          </div>
          {state ? <Bars quarters={quarters} metric={shown} /> : <BarsSkeleton />}
          {state ? (
            <p className={NOTE}>
              <span className="num">{change}</span>
              {basis && <span>{basis}</span>}
            </p>
          ) : (
            <div className={NOTE} aria-hidden>
              <SkeletonText className="text-sm leading-5" bar="w-32" />
              <SkeletonText className="text-sm leading-5" bar="w-20" />
            </div>
          )}
        </div>
      )}
      <Section title={ACTIONS_TITLE}>
        {!state ? (
          Array.from({ length: SKELETON_ACTIONS }, (_, i) => <ActionSkeleton key={i} />)
        ) : state.actions.length ? (
          <ul>
            {state.actions.map((a, i) => (
              <ActionRow key={`${a.exDate}-${i}`} a={a} today={today} />
            ))}
          </ul>
        ) : (
          <p className="py-3 text-muted-foreground">None on record.</p>
        )}
      </Section>
    </div>
  );
}
