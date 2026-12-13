"use client";
import { useEffect, useState } from "react";
import { getDeals, getInsiderTrades, type Deal, type InsiderTrade } from "@/app/lib/api";
import { Section } from "@/app/components/ds/Section";
import { SkeletonText } from "@/app/components/ds/Skeleton";
import { compact, price } from "@/app/lib/format";

/** Insider trades shown at most, and the rows the skeleton shows. */
const TRADES = 5;
/** Large deals shown at most. */
const DEALS = 5;

type State = {
  insider: { available: boolean; trades: InsiderTrade[] };
  deals: { available: boolean; date: string | null; deals: Deal[] };
} | null;

/**
 * A stock's insider trades and the latest session's large deals, fetched once per symbol and
 * drawn together, so Large deals never pushes in under a list still loading. `wanted` false
 * waits (a tab not opened yet).
 */
export function useInsider(symbol: string, wanted = true) {
  const [state, setState] = useState<State>(null);
  useEffect(() => {
    if (!wanted || !symbol) return;
    let live = true;
    Promise.all([
      getInsiderTrades(symbol).catch(() => ({ available: false, trades: [] })),
      getDeals(symbol).catch(() => ({ available: false, date: null, deals: [] })),
    ]).then(([insider, deals]) => live && setState({ insider, deals }));
    return () => {
      live = false;
    };
  }, [symbol, wanted]);
  return state;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-12-11" -> "11 Dec 2026". Written out, since en-GB spells September "Sept". */
const longDate = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
/** "2026-12-11" -> "11 Dec". */
const shortDate = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;

const inr0 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const one = (n: number) => (n < 10 ? n.toFixed(1).replace(/\.0$/, "") : inr0.format(Math.round(n)));
/** ₹16 Cr, ₹2.4 Cr, ₹45 L, ₹12,400. */
function shortRupees(n: number) {
  const a = Math.abs(n);
  if (a >= 1e7) return "₹" + one(a / 1e7) + " Cr";
  if (a >= 1e5) return "₹" + one(a / 1e5) + " L";
  return "₹" + inr0.format(a);
}

const DID: Record<InsiderTrade["action"], string> = { buy: "Bought", sell: "Sold", pledge: "Pledged", revoke: "Released", other: "Other" };

/** Name and what they did on the left, the size of it on the right; two lines each side. */
function Row({ name, sub, did, size }: { name: string; sub: string; did: string; size: string }) {
  return (
    <li className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <div className="truncate">{name}</div>
        <div className="truncate text-sm text-muted-foreground">{sub}</div>
      </div>
      <div className="shrink-0 text-right">
        <div className="font-semibold">{did}</div>
        <div className="num text-sm text-muted-foreground">{size}</div>
      </div>
    </li>
  );
}

function RowSkeleton() {
  return (
    <div aria-hidden className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <SkeletonText bar="w-36" />
        <SkeletonText className="text-sm" bar="w-28" />
      </div>
      <div className="shrink-0 flex flex-col items-end">
        <SkeletonText className="font-semibold" bar="w-14" />
        <SkeletonText className="num text-sm" bar="w-28" />
      </div>
    </div>
  );
}

function tradeSize(t: InsiderTrade) {
  const parts = [];
  if (t.shares > 0) parts.push(`${compact(t.shares)} shares`);
  if (t.value !== null && t.value > 0) parts.push(shortRupees(t.value));
  return parts.join(" · ") || "–";
}

/**
 * Insider trades, then the latest session's bulk and block deals, under the shareholding
 * pattern. Insider trades are left out when NSE couldn't be read; Large deals whenever there
 * are none, as on most days for most stocks.
 */
export function InsiderView({ state }: { state: State }) {
  if (!state) {
    return (
      <Section title="Insider trades">
        {Array.from({ length: TRADES }, (_, i) => (
          <RowSkeleton key={i} />
        ))}
      </Section>
    );
  }
  const { insider, deals } = state;
  const trades = insider.trades.slice(0, TRADES);
  const large = deals.available ? deals.deals.slice(0, DEALS) : [];
  if (!insider.available && !large.length) return null;
  return (
    <div className="flex flex-col gap-14">
      {insider.available && (
        <Section title="Insider trades">
          {trades.length ? (
            <ul>
              {trades.map((t, i) => (
                <Row
                  key={`${t.date}-${i}`}
                  name={t.name}
                  sub={[t.category, longDate(t.date)].filter(Boolean).join(" · ")}
                  did={DID[t.action]}
                  size={tradeSize(t)}
                />
              ))}
            </ul>
          ) : (
            <p className="py-3 text-muted-foreground">None on record.</p>
          )}
        </Section>
      )}
      {large.length > 0 && (
        <Section title="Large deals" aside={deals.date ? <span className="text-sm text-muted-foreground">{shortDate(deals.date)}</span> : undefined}>
          <ul>
            {large.map((d, i) => (
              <Row
                key={`${d.client}-${i}`}
                name={d.client}
                sub={d.kind === "block" ? "Block deal" : "Bulk deal"}
                did={d.side === "buy" ? "Bought" : "Sold"}
                size={`${compact(d.shares)} shares at ₹${price(d.price)}`}
              />
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
