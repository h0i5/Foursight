"use client";
import { useEffect, useState } from "react";
import { Section } from "@/app/components/ds/Section";
import { Hold } from "@/app/components/ds/Hold";
import { StatGrid } from "@/app/components/ds/StatGrid";
import { ACCOUNT_CHANGED, getAccount, type Holding, type Quote } from "@/app/lib/api";
import { pct, price, rupees, signedRupees } from "@/app/lib/format";

/**
 * What you hold of this stock, worked out from your holdings and the live price, so it
 * moves with the quote. Shows nothing when you don't hold it.
 */
export function YourPosition({ symbol, quote }: { symbol: string; quote: Quote | null }) {
  const [held, setHeld] = useState<Holding | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const load = () =>
      getAccount(0)
        .then((a) => setHeld(a.holdings.find((h) => h.symbol === symbol && h.quantity > 0) ?? null))
        .catch(() => {})
        .finally(() => setLoaded(true));
    load();
    window.addEventListener(ACCOUNT_CHANGED, load);
    return () => window.removeEventListener(ACCOUNT_CHANGED, load);
  }, [symbol]);

  // Held at last visit's height for this stock, and no room at all if you didn't hold it then.
  return (
    <Hold id={`pos-${symbol.replace(/[^A-Za-z0-9_-]/g, "_")}`} collapse ready={loaded && !!quote} fallback={<div aria-hidden className="h-full" />} className="empty:hidden">
      {held && quote ? <Position held={held} quote={quote} /> : null}
    </Hold>
  );
}

function Position({ held, quote }: { held: Holding; quote: Quote }) {
  const cost = held.quantity * held.avgPrice;
  const value = held.quantity * quote.ltp;
  const ret = value - cost;
  const today = held.quantity * (quote.ltp - quote.prevClose);
  const tone = (n: number) => (n > 0 ? "text-positive" : n < 0 ? "text-negative" : undefined);

  return (
    <Section title="Your position">
      <StatGrid
        cols={3}
        items={[
          { label: "Shares", value: held.quantity.toLocaleString("en-IN") },
          { label: "Avg price", value: "₹" + price(held.avgPrice) },
          { label: "Invested", value: rupees(cost) },
          { label: "Value now", value: rupees(value) },
          {
            label: "Return",
            value: (
              <span className={tone(ret)}>
                {signedRupees(ret)}
                <span className="block text-sm font-normal">{pct(cost ? (ret / cost) * 100 : 0)}</span>
              </span>
            ),
          },
          {
            label: "Today",
            value: (
              <span className={tone(today)}>
                {signedRupees(today)}
                <span className="block text-sm font-normal">{pct(quote.changePct)}</span>
              </span>
            ),
          },
        ]}
      />
    </Section>
  );
}
