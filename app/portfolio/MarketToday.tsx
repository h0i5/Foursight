"use client";
import { useEffect, useState } from "react";
import { Section } from "@/app/components/ds/Section";
import { StockRow } from "@/app/components/ds/StockRow";
import { Skeleton } from "@/app/components/ds/Skeleton";
import { getIndices, type IndexQuote } from "@/app/lib/api";
import { indexHref } from "@/app/lib/indices";
import type { Summary } from "@/app/lib/portfolio";
import { pct, signedRupees, tone } from "@/app/lib/format";
import { cn } from "@/app/lib/utils";
import Link from "next/link";

/**
 * How your holdings did today next to Nifty 50 and Sensex, then your best and worst holding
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
  const nifty = indices.find((i) => i.name === "Nifty 50");

  // Each holding's move today, as a share of what it was worth at the previous close.
  const moves = sum.positions
    .map((p) => ({ ...p, dayPct: p.value - p.dayChange > 0 ? (p.dayChange / (p.value - p.dayChange)) * 100 : 0 }))
    .sort((a, b) => b.dayPct - a.dayPct);
  const picks = [
    ...(moves.length ? [{ label: "Best today", p: moves[0] }] : []),
    ...(moves.length > 1 ? [{ label: "Worst today", p: moves[moves.length - 1] }] : []),
  ];

  const gap = held && nifty ? sum.dayChangePct - nifty.changePct : null;
  const line = (label: React.ReactNode, value: number, strong?: boolean) => (
    <div className="flex items-center justify-between py-2">
      <span className={strong ? "font-medium" : "text-muted-foreground"}>{label}</span>
      <span className={cn("num font-semibold", tone(value))}>{pct(value)}</span>
    </div>
  );

  return (
    <Section title={held ? "You and the market today" : "Market today"}>
      <div className="text-[15px]">
        {held && line("Your holdings", sum.dayChangePct, true)}
        {!ix
          ? [0, 1].map((i) => (
              <div key={i} className="flex justify-between py-2.5">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 w-14" />
              </div>
            ))
          : indices.map((i) => (
              <div key={i.name}>
                {line(
                  <Link href={indexHref(i.name) ?? "/stocks"} className="hover:text-foreground transition-colors">
                    {i.name}
                  </Link>,
                  i.changePct
                )}
              </div>
            ))}
        {gap != null && Math.abs(gap) >= 0.01 && (
          <p className="mt-1 text-sm text-muted-foreground">
            {gap > 0 ? "Ahead of" : "Behind"} the Nifty 50 by {Math.abs(gap).toFixed(2)} percentage points today.
          </p>
        )}
      </div>
      {picks.length > 0 && (
        <div className="mt-4">
          {picks.map(({ label, p }) => (
            <StockRow
              key={label}
              symbol={p.symbol}
              sub={label}
              right={
                <div className="text-right shrink-0">
                  <div className={cn("num font-semibold", tone(p.dayPct))}>{pct(p.dayPct)}</div>
                  <div className={cn("text-sm", tone(p.dayChange))}>{signedRupees(p.dayChange)}</div>
                </div>
              }
            />
          ))}
        </div>
      )}
    </Section>
  );
}
