"use client";
import { RequireLogin } from "@/app/components/ds/RequireLogin";
import { useEffect, useState } from "react";
import { Page, Section } from "@/app/components/ds/Section";
import { Change } from "@/app/components/ds/Change";
import { StockRow } from "@/app/components/ds/StockRow";
import { RowSkeleton, Skeleton } from "@/app/components/ds/Skeleton";
import { Empty } from "@/app/components/ds/Empty";
import { getAccount, getProfit, type Order } from "@/app/lib/api";
import { ALLOC_COLORS, summarize, type Summary } from "@/app/lib/portfolio";
import { pct, price, rupees, signedRupees } from "@/app/lib/format";
import { OrderRow } from "./OrderRow";
import { MarketToday } from "./MarketToday";

function PortfolioPageInner() {
  const [sum, setSum] = useState<Summary | null>(null);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    Promise.all([getAccount(6), getProfit().catch(() => null)])
      .then(([a, p]) => {
        setSum(summarize(a, p));
        setOrders(a.orders);
      })
      .catch(() => setFailed(true));
  }, []);

  if (failed) {
    return (
      <Page>
        <Empty title="We couldn't load your portfolio" body="Check your connection and refresh the page." />
      </Page>
    );
  }

  // Allocation as one bar: the three biggest holdings, the rest as one share, then cash.
  // Holdings under half a percent are too thin to see, so they're left out.
  const share = (v: number) => (sum && sum.total > 0 ? (v / sum.total) * 100 : 0);
  const visible = sum ? sum.positions.filter((p) => share(p.value) >= 0.5) : [];
  const rest = visible.slice(3);
  const parts = sum
    ? [
        ...visible.slice(0, 3).map((p, i) => ({ label: p.symbol, value: p.value, color: ALLOC_COLORS[i % ALLOC_COLORS.length] })),
        ...(rest.length ? [{ label: `${rest.length} more`, value: rest.reduce((s, p) => s + p.value, 0), color: "rgb(var(--muted-foreground))" }] : []),
        { label: "Cash", value: sum.cash, color: "rgb(var(--border))" },
      ].filter((x) => x.value > 0)
    : [];

  return (
    <Page>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-x-16 gap-y-14">
        <div className="min-w-0 space-y-14">
          <div>
            <p className="text-muted-foreground">Your portfolio</p>
            {sum ? (
              <>
                <div className="num big-num mt-2">{rupees(sum.total)}</div>
                {sum.positions.length > 0 && (
                  <Change change={sum.dayChange} changePct={sum.dayChangePct} suffix="today" className="mt-3 block text-base" />
                )}
                <p className="mt-1 text-sm text-muted-foreground">
                  <span className="num">{rupees(sum.cash)}</span> cash to trade
                </p>
              </>
            ) : (
              <>
                <Skeleton className="h-12 w-60 mt-3" />
                <Skeleton className="h-5 w-44 mt-4" />
              </>
            )}

            {sum && sum.total > 0 && (
              <div className="mt-7">
                <div className="flex h-1.5 gap-0.5 rounded-full overflow-hidden">
                  {parts.map((p) => (
                    <div key={p.label} style={{ flex: p.value, background: p.color }} title={p.label} />
                  ))}
                </div>
                <ul className="mt-3 flex flex-wrap gap-x-3.5 gap-y-1 text-[13px]">
                  {parts.map((p) => (
                    <li key={p.label} className="flex items-center gap-1.5">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: p.color }} />
                      <span>{p.label}</span>
                      <span className="num text-muted-foreground">{Math.round(share(p.value))}%</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <Section
            title="Holdings"
            aside={
              sum && sum.positions.length > 0 ? (
                <div className="text-right text-[13px] leading-snug">
                  <div className="num font-semibold">{rupees(sum.holdingsValue)}</div>
                  <div className={sum.pnl >= 0 ? "text-positive" : "text-negative"}>
                    <span className="num">{signedRupees(sum.pnl)}</span> ({pct(sum.pnlPct)}) overall
                  </div>
                </div>
              ) : undefined
            }
          >
            {!sum ? (
              <RowSkeleton />
            ) : sum.positions.length ? (
              <div>
                <div className="hidden md:grid grid-cols-[minmax(0,1fr)_110px_120px_140px] gap-4 text-sm text-muted-foreground pb-2 border-b border-border">
                  <span>Stock</span>
                  <span className="text-right">Avg price</span>
                  <span className="text-right">Value</span>
                  <span className="text-right">Return</span>
                </div>
                {sum.positions.map((p) => (
                  <StockRow
                    key={p.symbol}
                    symbol={p.symbol}
                    name={`${p.quantity} ${p.quantity === 1 ? "share" : "shares"}`}
                    right={
                      <div className="flex md:grid md:grid-cols-[110px_120px_140px] gap-x-4 text-right shrink-0 flex-col">
                        <span className="num text-muted-foreground hidden md:block">₹{price(p.avgPrice)}</span>
                        <span className="num font-semibold">{rupees(p.value)}</span>
                        <span className={`num text-sm md:text-base ${p.pnl >= 0 ? "text-positive" : "text-negative"}`}>
                          <span className="whitespace-nowrap">{signedRupees(p.pnl)}</span>
                          <span className="hidden md:block whitespace-nowrap">({pct(p.pnlPct)})</span>
                        </span>
                      </div>
                    }
                  />
                ))}
              </div>
            ) : (
              <Empty title="You don't own any stocks yet" body="Find a company you know and buy a few shares with your practice money." action="Explore stocks" href="/stocks" />
            )}
          </Section>
        </div>

        <aside>
          <div className="lg:sticky lg:top-24 space-y-12">
            {sum && <MarketToday sum={sum} />}
            <Section title="Recent orders" action="See all" href="/portfolio/orders">
              {!orders ? (
                <RowSkeleton rows={4} />
              ) : orders.length ? (
                orders.slice(0, 6).map((o, i) => <OrderRow key={i} order={o} compact />)
              ) : (
                <p className="text-muted-foreground py-4">Your trades will show up here.</p>
              )}
            </Section>
          </div>
        </aside>
      </div>
    </Page>
  );
}

export default function PortfolioPage() {
  return (
    <RequireLogin>
      <PortfolioPageInner />
    </RequireLogin>
  );
}
