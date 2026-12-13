"use client";
import { useEffect, useState } from "react";
import { getFilings, type Filing } from "@/app/lib/api";
import { SkeletonText } from "@/app/components/ds/Skeleton";
import { cn } from "@/app/lib/utils";

/** How many filings the list shows. The fetch and the skeleton both use it. */
export const FILINGS_SHOWN = 8;

type State = { available: boolean; filings: Filing[] } | null;

/** A stock's filings, fetched once per symbol. `wanted` false waits (a tab not opened yet). */
export function useFilings(symbol: string, wanted = true, limit = FILINGS_SHOWN) {
  const [state, setState] = useState<State>(null);
  useEffect(() => {
    if (!wanted || !symbol) return;
    let live = true;
    getFilings(symbol, limit)
      .then((d) => live && setState(d))
      .catch(() => live && setState({ available: false, filings: [] }));
    return () => {
      live = false;
    };
  }, [symbol, wanted, limit]);
  return state;
}

const IST = "Asia/Kolkata";

/** "Today, 6:30 PM", "Yesterday", "10 Dec", or "10 Dec 2025" for another year. */
export function filedWhen(iso: string, now = new Date()) {
  const t = new Date(iso);
  const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: IST });
  const yesterday = new Date(now.getTime() - 86_400_000);
  if (day(t) === day(now)) return `Today, ${t.toLocaleTimeString("en-IN", { timeZone: IST, hour: "numeric", minute: "2-digit" }).toUpperCase()}`;
  if (day(t) === day(yesterday)) return "Yesterday";
  const sameYear = t.toLocaleDateString("en-IN", { timeZone: IST, year: "numeric" }) === now.toLocaleDateString("en-IN", { timeZone: IST, year: "numeric" });
  return t.toLocaleDateString("en-GB", { timeZone: IST, day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) });
}

/** One filing: what kind and when on a quiet line, then what it says. Opens the filing on NSE. */
function FilingRow({ f }: { f: Filing }) {
  const body = (
    <>
      <p className="text-sm text-muted-foreground truncate">
        {f.category} · {filedWhen(f.time)}
      </p>
      <p className="mt-0.5 line-clamp-2 leading-snug">{f.summary ?? f.category}</p>
    </>
  );
  const cls = "block py-3 row-bleed";
  return f.url ? (
    <a href={f.url} target="_blank" rel="noopener noreferrer" className={cn(cls, "row-hover")}>
      {body}
    </a>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function FilingSkeleton() {
  return (
    <div aria-hidden className="py-3">
      <SkeletonText className="text-sm" bar="w-40" />
      <SkeletonText className="mt-0.5 leading-snug" bar="w-full" />
      <SkeletonText className="leading-snug" bar="w-2/3" />
    </div>
  );
}

/** The list, with its loading and empty states. */
export function FilingsList({ state, rows = FILINGS_SHOWN }: { state: State; rows?: number }) {
  if (!state) {
    return (
      <div>
        {Array.from({ length: rows }, (_, i) => (
          <FilingSkeleton key={i} />
        ))}
      </div>
    );
  }
  if (!state.available) return <p className="py-3 text-muted-foreground">Filings aren&apos;t loading right now.</p>;
  if (state.filings.length === 0) return <p className="py-3 text-muted-foreground">No filings in the past four months.</p>;
  return (
    <div>
      {state.filings.slice(0, rows).map((f) => (
        <FilingRow key={f.id} f={f} />
      ))}
    </div>
  );
}
