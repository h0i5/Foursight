"use client";
import { RequireLogin } from "@/app/components/ds/RequireLogin";
import { track } from "@/app/lib/analytics";
import { useEffect, useState } from "react";
import { Segmented } from "@/app/components/ds/Segmented";
import { Page, Section } from "@/app/components/ds/Section";
import { Change } from "@/app/components/ds/Change";
import { StockRow } from "@/app/components/ds/StockRow";
import { RowSkeleton, Skeleton, SkeletonText } from "@/app/components/ds/Skeleton";
import { Hold } from "@/app/components/ds/Hold";
import { Empty } from "@/app/components/ds/Empty";
import { getAccount, getProfit, type Order } from "@/app/lib/api";
import { ALLOC_COLORS, summarize, type Summary } from "@/app/lib/portfolio";
import { pct, price, rupees, signedRupees } from "@/app/lib/format";
import { OrderRow } from "./OrderRow";
import { LoadError } from "@/app/components/ds/LoadError";
import { MarketToday } from "./MarketToday";
import { WaitingNote } from "./WaitingOrders";
import { Tooltip } from "@/app/components/ds/Tooltip";

function PortfolioPageInner() {
  const [sum, setSum] = useState<Summary | null>(null);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState<"total" | "today">("total");

  useEffect(() => {
    Promise.all([getAccount(6), getProfit().catch(() => null)])
      .then(([a, p]) => {
        setSum(summarize(a, p));
        setOrders(a.orders);
      })
      .catch(() => setFailed(true));
  }, [attempt]);

  // Everything on this page comes from that one request, so it gets one retry, in place.
  if (failed) {
    return (
      <Page>
        <LoadError
              what="your portfolio"
              onRetry={() => {
                setFailed(false);
                setAttempt((n) => n + 1);
              }}
            />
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
        { label: "Cash", value: sum.cash, color: "rgb(var(--background))" },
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
            {/* Held at the height it had last visit (see Hold), with a skeleton of the same shape
                for a first visit. */}
            <Hold id="pf-top" ready={!!sum} fallback={<TopSkeleton />}>
            {sum && (
              <>
                <div className="num big-num mt-2">{rupees(sum.total)}</div>
                {sum.positions.length > 0 && (
                  <Change change={sum.dayChange} changePct={sum.dayChangePct} suffix="today" className="mt-3 block text-base" />
                )}
                {/* The whole portfolio in one card: what went in, what it's worth, the return
                    and the cash left. The strip under it is every holding and cash, in the
                    colours each row's dot repeats with its share. */}
                <div className="mt-6 rounded-[24px] bg-muted p-4 md:p-5">
                  <dl className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-3.5">
                    <div className="min-w-0">
                      <dt className="text-xs text-muted-foreground">Invested</dt>
                      <dd className="num font-semibold whitespace-nowrap">{rupees(sum.invested)}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-xs text-muted-foreground">Current</dt>
                      <dd className="num font-semibold whitespace-nowrap">{rupees(sum.holdingsValue)}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-xs text-muted-foreground">Total return</dt>
                      <dd className={`whitespace-nowrap ${sum.pnl > 0 ? "text-positive" : sum.pnl < 0 ? "text-negative" : ""}`}>
                        <span className="num font-semibold">{signedRupees(sum.pnl)}</span>{" "}
                        <span className="text-xs font-medium">{pct(sum.pnlPct)}</span>
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-xs text-muted-foreground">Cash to trade</dt>
                      <dd className="num font-semibold whitespace-nowrap">{rupees(sum.cash)}</dd>
                    </div>
                  </dl>
                  {sum.total > 0 && (
                    <div className="mt-4 flex h-1.5 gap-0.5 rounded-full overflow-hidden" role="img" aria-label={parts.map((x) => `${x.label} ${shareText(x.value)}`).join(", ")}>
                      {parts.map((x) => (
                        <Tooltip key={x.label} content={`${x.label} ${shareText(x.value)}`} describe={false}>
                          <div className="min-w-[3px]" style={{ flex: x.value, background: x.color }} />
                        </Tooltip>
                      ))}
                    </div>
                  )}
                </div>
                <WaitingNote className="mt-3 rounded-2xl bg-muted px-4 py-3" />
              </>
            )}
            </Hold>
          </div>

          <Hold
            id="pf-holdings"
            ready={!!sum}
            fallback={
              <section className="min-w-0">
                <div className="flex items-center justify-between gap-4 pb-2.5 border-b border-border">
                  <h2 className="font-display text-xl font-semibold tracking-tight">Holdings</h2>
                </div>
                <RowSkeleton rows={5} hold="pf-holdings" />
              </section>
            }
          >
          <section className="min-w-0">
            {/* Each holding, apart from the totals above: the header is just the count and
                the switch between the return since buying and today's change. */}
            <div className="flex items-center justify-between gap-4 pb-2.5 border-b border-border">
              <h2 className="font-display text-xl font-semibold tracking-tight">
                Holdings
                {sum && sum.positions.length > 0 && <span className="ml-2 font-sans text-sm font-medium text-muted-foreground">{sum.positions.length}</span>}
              </h2>
              {sum && sum.positions.length > 0 && (
                <Segmented
                  label="Show return"
                  value={view}
                  onChange={(v) => {
                    track("portfolio-view", { view: v });
                    setView(v);
                  }}
                  options={[
                    { value: "total", label: "Return" },
                    { value: "today", label: "Today" },
                  ]}
                />
              )}
            </div>
            {!sum ? null : sum.positions.length ? (
              <div>
                <div className="hidden md:grid grid-cols-[minmax(0,1fr)_100px_120px_180px] gap-4 text-xs text-muted-foreground py-2.5 border-b border-border">
                  <span>Stock</span>
                  <span className="text-right">Avg price</span>
                  <span className="text-right">Value</span>
                  <span className="text-right">{view === "total" ? "Return" : "Today"}</span>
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
                        <div className="flex flex-col md:grid md:grid-cols-[100px_120px_180px] md:items-center gap-x-4 text-right shrink-0">
                          <span className="num text-muted-foreground hidden md:block">₹{price(p.avgPrice)}</span>
                          <span className="num font-semibold">{rupees(p.value)}</span>
                          <span className={`num text-sm whitespace-nowrap ${tone}`}>
                            {signedRupees(amt)} ({pct(rate)})
                          </span>
                        </div>
                      }
                    />
                  );
                })}
              </div>
            ) : (
              <Empty title="You don't own any stocks yet" action="Explore stocks" href="/stocks" />
            )}
          </section>
          </Hold>
        </div>

        <aside>
          <Hold
            id="pf-aside"
            className="lg:sticky lg:top-24"
            ready={!!sum && !!orders}
            fallback={
              <Section title="Recent orders" action="See all" href="/portfolio/orders">
                <RowSkeleton rows={4} hold="pf-aside" />
              </Section>
            }
          >
          <div className="space-y-10">
            {sum && <MarketToday sum={sum} />}
            <Section title="Recent orders" action="See all" href="/portfolio/orders">
              {!orders ? null : orders.length ? (
                orders.slice(0, 4).map((o, i) => <OrderRow key={i} order={o} compact />)
              ) : (
                <p className="text-muted-foreground py-4">No orders yet.</p>
              )}
            </Section>
          </div>
          </Hold>
        </aside>
      </div>
    </Page>
  );
}

/** The balance and summary card while loading: the same boxes and line heights. */
function TopSkeleton() {
  const bar = "bg-foreground/10";
  return (
    <div aria-hidden>
      <SkeletonText className="num big-num mt-2" bar="w-60" />
      <SkeletonText className="mt-3 text-base" bar="w-44" />
      <div className="mt-6 rounded-[24px] bg-muted p-4 md:p-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-3.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i}>
              <SkeletonText className="text-xs" bar={`w-14 ${bar}`} />
              <SkeletonText className="num font-semibold" bar={`w-20 ${bar}`} />
            </div>
          ))}
        </div>
        <Skeleton className={`mt-4 h-1.5 w-full ${bar}`} />
      </div>
    </div>
  );
}

export default function PortfolioPage() {
  return (
    <RequireLogin>
      <PortfolioPageInner />
    </RequireLogin>
  );
}
