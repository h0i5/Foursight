"use client";
import { AutoHeight } from "@/app/components/ds/AutoHeight";
import { HoverArrow } from "@/app/components/ds/HoverArrow";
import { track } from "@/app/lib/analytics";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Page, Section } from "@/app/components/ds/Section";
import { TextTabs } from "@/app/components/ds/TextTabs";
import { StockRow } from "@/app/components/ds/StockRow";
import { RowSkeleton, SkeletonText } from "@/app/components/ds/Skeleton";
import { Hold } from "@/app/components/ds/Hold";
import { Change } from "@/app/components/ds/Change";
import { Empty } from "@/app/components/ds/Empty";
import { RetryRow } from "@/app/components/ds/LoadError";
import {
  getAccount,
  getIndices,
  getMarketCapLeaders,
  getMoversByCap,
  getProfit,
  getWatchlist,
  type CapBucket,
  type IndexQuote,
  type Point,
  type MarketCapRow,
  type MoversByCap,
  type WatchItem,
} from "@/app/lib/api";
import { summarize, type Summary } from "@/app/lib/portfolio";
import { croreCap, price, rupees } from "@/app/lib/format";
import { username } from "@/app/lib/session";
import { firstName, useProfile } from "@/app/lib/profile";
import { companyName } from "@/app/lib/names";
import { saveWatchlist } from "@/app/lib/watch-cache";
import { INDICES, getIndexDay, type IndexId } from "@/app/lib/indices";
import { IndexCards } from "@/app/components/ds/IndexCards";
import { cn } from "@/app/lib/utils";
import { InstallPrompt } from "@/app/components/pwa/InstallPrompt";
import { ConnectAgentCard } from "@/app/components/agents/ConnectAgentCard";

// Rows in Biggest companies; the skeleton holds space for exactly this many.
const CAPS = 10;
const MOVERS = 4;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function DashboardPage() {
  const profile = useProfile();
  const [tokenName, setTokenName] = useState("");
  // The person's first name once their profile is known; the sign-in name until then.
  const name = firstName(profile) || (profile === "pending" ? "" : tokenName);
  const [hello, setHello] = useState("");
  const [sum, setSum] = useState<Summary | null>(null);
  const [indices, setIndices] = useState<IndexQuote[] | null>(null);
  const [indexDays, setIndexDays] = useState<Partial<Record<IndexId, Point[]>>>({});
  const [movers, setMovers] = useState<MoversByCap | null>(null);
  const [caps, setCaps] = useState<MarketCapRow[] | null>(null);
  const [watch, setWatch] = useState<WatchItem[] | null>(null);
  const [cap, setCap] = useState<CapBucket>("large");
  // Each section loads on its own; one that fails shows its own Try again.
  const [failed, setFailed] = useState<Partial<Record<"sum" | "movers" | "caps" | "watch", boolean>>>({});
  const fail = (k: keyof typeof failed) => () => setFailed((f) => ({ ...f, [k]: true }));
  const retry = (k: keyof typeof failed, load: () => void) => () => {
    setFailed((f) => ({ ...f, [k]: false }));
    load();
  };

  const loadSum = () =>
    Promise.all([getAccount(0), getProfit().catch(() => null)])
      .then(([a, p]) => setSum(summarize(a, p)))
      .catch(fail("sum"));
  const loadMovers = () => getMoversByCap().then(setMovers).catch(fail("movers"));
  const loadCaps = () => getMarketCapLeaders().then(setCaps).catch(fail("caps"));
  const loadWatch = () =>
    getWatchlist()
      .then((xs) => {
        setWatch(xs);
        saveWatchlist(xs.map((x) => x.symbol));
      })
      .catch(fail("watch"));

  useEffect(() => {
    setTokenName(username());
    setHello(greeting());
    loadSum();
    getIndices().then(setIndices).catch(() => setIndices([]));
    // Today's line for each index card; no sign-in or database reads.
    INDICES.forEach((x) => getIndexDay(x.id).then((pts) => setIndexDays((d) => ({ ...d, [x.id]: pts }))));
    loadMovers();
    loadCaps();
    loadWatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  return (
    <Page>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-x-16 gap-y-14">
        <div className="min-w-0 space-y-14">
          {/* Balance */}
          <div>
            {/* The greeting depends on the time here, so it fills in after the page starts; the line is
                always there so nothing below moves. */}
            <p className="text-muted-foreground">{hello ? `${hello}${name ? `, ${name}` : ""}` : "\u00a0"}</p>
            {sum ? (
              <Link href="/portfolio" className="group inline-block mt-2">
                <span className="num big-num block">{rupees(sum.total)}</span>
                <span className="mt-3 flex items-center gap-2">
                  {sum.positions.length > 0 ? (
                    <Change change={sum.dayChange} changePct={sum.dayChangePct} suffix="today" />
                  ) : (
                    <span className="text-muted-foreground">Your portfolio</span>
                  )}
                  <HoverArrow className="text-muted-foreground group-hover:text-foreground" />
                </span>
              </Link>
            ) : failed.sum ? (
              <RetryRow what="Your balance" onRetry={retry("sum", loadSum)} className="mt-2" />
            ) : (
              // Same boxes as the loaded link above: an inline block with the big number and one line.
              <span aria-hidden className="inline-block mt-2">
                <SkeletonText className="num big-num" bar="w-60" />
                <SkeletonText className="mt-3" bar="w-44" />
              </span>
            )}
          </div>

          <IndexCards indices={indices} days={indexDays} />

          {/* Movers */}
          <Section title="Top movers" action="See all" href="/stocks#movers">
            <TextTabs
              className="mb-2"
              label="Company size"
              value={cap}
              onChange={(c) => {
                track("movers-cap", { cap: c });
                setCap(c);
              }}
              options={[
                { value: "large", label: "Large cap" },
                { value: "mid", label: "Mid cap" },
                { value: "small", label: "Small cap" },
              ]}
            />
            {/* Gainers and losers side by side on laptops, one under the other on phones. */}
            {failed.movers && !movers ? (
              <RetryRow what="Today's movers" onRetry={retry("movers", loadMovers)} />
            ) : (
            <AutoHeight>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-6">
              {(
                [
                  ["gainers", "Gainers", "text-positive"],
                  ["losers", "Losers", "text-negative"],
                ] as const
              ).map(([key, title, tone]) => {
                const list = movers?.[key][cap] ?? [];
                return (
                  <div key={key} className="min-w-0">
                    <h3 className={cn("text-sm font-semibold mt-2 mb-1", tone)}>{title}</h3>
                    {!movers ? (
                      <RowSkeleton rows={MOVERS} />
                    ) : list.length ? (
                      list.slice(0, MOVERS).map((m) => <StockRow key={m.symbol} {...m} />)
                    ) : (
                      <p className="text-muted-foreground py-6">Nothing yet today.</p>
                    )}
                  </div>
                );
              })}
            </div>
            </AutoHeight>
            )}
          </Section>

          {/* Market cap */}
          <Section title="Biggest companies">
            <div>
              <div className="hidden md:grid grid-cols-[minmax(0,1fr)_120px_120px_110px] gap-4 text-sm text-muted-foreground pb-2 border-b border-border">
                <span>Company</span>
                <span className="text-right">Price</span>
                <span className="text-right">Today</span>
                <span className="text-right">Market cap</span>
              </div>
              {failed.caps && !caps ? (
                <RetryRow what="The biggest companies" onRetry={retry("caps", loadCaps)} />
              ) : !caps ? (
                <RowSkeleton rows={CAPS} />
              ) : (
                caps.slice(0, CAPS).map((r) => (
                  <StockRow
                    key={r.symbol}
                    symbol={r.symbol}
                    name={r.name}
                    right={
                      <div className="grid grid-cols-1 md:grid-cols-[120px_120px_110px] gap-x-4 text-right shrink-0">
                        <span className="num font-semibold">₹{price(r.ltp)}</span>
                        <Change change={r.change} changePct={r.changePct} mode="pct" className="text-sm md:text-base" />
                        <span className="num text-muted-foreground hidden md:block">{croreCap(r.marketCapCr)}</span>
                      </div>
                    }
                  />
                ))
              )}
            </div>
          </Section>
        </div>

        {/* Watchlist */}
        <aside>
          <div className="lg:sticky lg:top-24">
            <Section title="Watchlist" action="Edit" href="/watchlist">
              <Hold id="home-watch" ready={!!watch || !!failed.watch} fallback={<RowSkeleton rows={4} hold="home-watch" />}>
                {failed.watch && !watch ? (
                  <RetryRow what="Your watchlist" onRetry={retry("watch", loadWatch)} />
                ) : watch?.length ? (
                  watch.slice(0, 8).map((w) => <StockRow key={w.symbol} {...w} name={companyName(w.symbol)} />)
                ) : (
                  <Empty title="Your watchlist is empty" body="Star a stock to add it." action="Explore stocks" href="/stocks" />
                )}
              </Hold>
            </Section>
            <InstallPrompt className="mt-10" />
            <ConnectAgentCard className="mt-10" />
          </div>
        </aside>
      </div>
    </Page>
  );
}
