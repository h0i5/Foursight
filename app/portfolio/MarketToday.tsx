"use client";
import { useEffect, useState } from "react";
import { Section } from "@/app/components/ds/Section";
import { StockRow } from "@/app/components/ds/StockRow";
import { SkeletonText } from "@/app/components/ds/Skeleton";
import { getIndices, type IndexQuote } from "@/app/lib/api";
import { indexHref } from "@/app/lib/indices";
import type { Summary } from "@/app/lib/portfolio";
import { pct, signedRupees, tone } from "@/app/lib/format";
import { cn } from "@/app/lib/utils";
import Link from "next/link";

/**
 * How your holdings did today, with Nifty 50 and Sensex on one line under it, then your best and worst holding
 * today. With nothing held yet, just the two indices. The index figures come from the same
 * market data as the home page, which needs no database reads.
 */
export function MarketToday({ sum }: { sum: Summary }) {
  const [ix, setIx] = useState<IndexQuote[] | null>(null);
  useEffect(() => {
    getIndices().then(setIx).catch(() => setIx([]));
  }, []);

  const held = sum.positions.length > 0;
  const indices = (ix ?? []).filter((i) => i.name === "Nifty 50" || i.name === "Sensex");

  // Each holding's move today, as a share of what it was worth at the previous close.
  const moves = sum.positions
    .map((p) => ({ ...p, dayPct: p.value - p.dayChange > 0 ? (p.dayChange / (p.value - p.dayChange)) * 100 : 0 }))
    .sort((a, b) => b.dayPct - a.dayPct);
  const picks = [
    ...(moves.length ? [{ label: "Best today", p: moves[0] }] : []),
    ...(moves.length > 1 ? [{ label: "Worst today", p: moves[moves.length - 1] }] : []),
  ];


  return (
    <Section title={held ? "You and the market today" : "Market today"}>
      {/* Your holdings' move is the headline; the two indices sit on one line under it to
          compare against, so the numbers say "ahead" or "behind" without a sentence. */}
      {held && (
        <div className="flex items-baseline justify-between">
          <span className="font-medium">Your holdings</span>
          <span className={cn("num text-xl font-semibold", tone(sum.dayChangePct))}>{pct(sum.dayChangePct)}</span>
        </div>
      )}
      <div className={cn("flex flex-wrap gap-x-5 gap-y-1 text-sm", held && "mt-1.5")}>
        {!ix
          ? [0, 1].map((i) => <SkeletonText key={i} className="text-sm" bar="w-28" />)
          : indices.map((i) => (
              <Link key={i.name} href={indexHref(i.name) ?? "/stocks"} className="text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap">
                {i.name} <span className={cn("num font-medium", tone(i.changePct))}>{pct(i.changePct)}</span>
              </Link>
            ))}
      </div>
      {picks.length > 0 && (
        <div className="mt-4">
          {picks.map(({ label, p }) => (
            <StockRow
              key={label}
              symbol={p.symbol}
              sub={
                <>
                  {label} · <span className={cn("num", tone(p.dayChange))}>{signedRupees(p.dayChange)}</span>
                </>
              }
              right={<div className={cn("num font-semibold text-right shrink-0", tone(p.dayPct))}>{pct(p.dayPct)}</div>}
            />
          ))}
        </div>
      )}
    </Section>
  );
}
