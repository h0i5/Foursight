"use client";
import { RequireLogin } from "@/app/components/ds/RequireLogin";
import { useEffect, useState } from "react";
import { Segmented } from "@/app/components/ds/Segmented";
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
import { WaitingNote } from "./WaitingOrders";

function PortfolioPageInner() {
  const [sum, setSum] = useState<Summary | null>(null);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<"total" | "today">("total");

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

  // Allocation as one bar with every holding and cash, each labelled below, so nothing is
  // folded away. Each holding's row repeats its share beside a dot of the same colour.
  const share = (v: number) => (sum && sum.total > 0 ? (v / sum.total) * 100 : 0);
  const colorOf = (i: number) => ALLOC_COLORS[i % ALLOC_COLORS.length];
  const parts = sum
    ? [
        ...sum.positions.map((p, i) => ({ label: p.symbol, value: p.value, color: colorOf(i) })),
        { label: "Cash", value: sum.cash, color: "rgb(var(--border))" },
      ].filter((x) => x.value > 0)
    : [];
  const shareText = (v: number) => {
    const x = share(v);
    return x > 0 && x < 1 ? "<1%" : `${Math.round(x)}%`;
  };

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
                <WaitingNote className="mt-5 rounded-2xl bg-muted px-4 py-3" />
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
                    <div key={p.label} className="min-w-[3px]" style={{ flex: p.value, background: p.color }} title={`${p.label} ${shareText(p.value)}`} />
                  ))}
                </div>
                <ul className="mt-3 flex flex-wrap gap-x-3.5 gap-y-1 text-[13px]">
                  {parts.map((p) => (
                    <li key={p.label} className="flex items-center gap-1.5">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: p.color }} />
                      <span>{p.label}</span>
                      <span className="num text-muted-foreground">{shareText(p.value)}</span>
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
                  <div className="text-muted-foreground">
                    <span className="num">{rupees(sum.invested)}</span> invested
                  </div>
                </div>
              ) : undefined
            }
          >
            {!sum ? (
              <RowSkeleton />
            ) : sum.positions.length ? (
              <div>
                {/* One header row on every screen. The last column switches between the
                    return since buying and today's change, as Groww and Kite let you. */}
                <div className="flex items-center justify-between md:grid md:grid-cols-[minmax(0,1fr)_110px_120px_150px] gap-4 text-sm text-muted-foreground pb-2 border-b border-border">
                  <span>{sum.positions.length} {sum.positions.length === 1 ? "stock" : "stocks"}</span>
                  <span className="hidden md:block text-right">Avg price</span>
                  <span className="hidden md:block text-right">Value</span>
                  <Segmented
                    className="md:justify-self-end -my-1"
                    label="Show return"
                    value={view}
                    onChange={setView}
                    options={[
                      { value: "total", label: "Return" },
                      { value: "today", label: "Today" },
                    ]}
                  />
                </div>
                {sum.positions.map((p, i) => {
                  const amt = view === "total" ? p.pnl : p.dayChange;
                  const before = p.value - p.dayChange;
                  const rate = view === "total" ? p.pnlPct : before > 0 ? (p.dayChange / before) * 100 : 0;
                  const tone = amt > 0 ? "text-positive" : amt < 0 ? "text-negative" : "text-muted-foreground";
                  return (
                    <StockRow
                      key={p.symbol}
                      symbol={p.symbol}
                      sub={
                        <>
                          {p.quantity} {p.quantity === 1 ? "share" : "shares"}
                          <span className="mx-1.5">·</span>
                          <span className="inline-block h-2 w-2 rounded-full align-middle mr-1 -mt-0.5" style={{ background: colorOf(i) }} aria-hidden />
                          <span className="num">{shareText(p.value)}</span>
                          <span className="sr-only"> of your portfolio</span>
                        </>
                      }
                      right={
                        <div className="flex flex-col md:grid md:grid-cols-[110px_120px_150px] md:items-center gap-x-4 text-right shrink-0">
                          <span className="num text-muted-foreground hidden md:block">₹{price(p.avgPrice)}</span>
                          <span className="num font-semibold">{rupees(p.value)}</span>
                          <span className={`num text-sm md:text-base whitespace-nowrap ${tone}`}>
                            {signedRupees(amt)} <span className="md:block md:text-sm">({pct(rate)})</span>
                          </span>
                        </div>
                      }
                    />
                  );
                })}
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
