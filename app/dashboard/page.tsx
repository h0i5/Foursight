"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Page, Section } from "@/app/components/ds/Section";
import { Segmented } from "@/app/components/ds/Segmented";
import { StockRow } from "@/app/components/ds/StockRow";
import { RowSkeleton, Skeleton } from "@/app/components/ds/Skeleton";
import { Change } from "@/app/components/ds/Change";
import { Empty } from "@/app/components/ds/Empty";
import {
  getAccount,
  getIndices,
  getMarketCapLeaders,
  getMoversByCap,
  getProfit,
  getWatchlist,
  type CapBucket,
  type IndexQuote,
  type MarketCapRow,
  type MoversByCap,
  type WatchItem,
} from "@/app/lib/api";
import { summarize, type Summary } from "@/app/lib/portfolio";
import { croreCap, price, rupees } from "@/app/lib/format";
import { username } from "@/app/lib/session";
import { companyName } from "@/app/lib/names";
import { saveWatchlist } from "@/app/lib/watch-cache";
import { indexByName, indexHref } from "@/app/lib/indices";
import { IndexIcon } from "@/app/components/ds/IndexIcon";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function DashboardPage() {
  const [name, setName] = useState("");
  const [hello, setHello] = useState("");
  const [sum, setSum] = useState<Summary | null>(null);
  const [indices, setIndices] = useState<IndexQuote[] | null>(null);
  const [movers, setMovers] = useState<MoversByCap | null>(null);
  const [caps, setCaps] = useState<MarketCapRow[] | null>(null);
  const [watch, setWatch] = useState<WatchItem[] | null>(null);
  const [dir, setDir] = useState<"gainers" | "losers">("gainers");
  const [cap, setCap] = useState<CapBucket>("large");

  useEffect(() => {
    setName(username());
    setHello(greeting());
    Promise.all([getAccount(0), getProfit().catch(() => null)])
      .then(([a, p]) => setSum(summarize(a, p)))
      .catch(() => {});
    getIndices().then(setIndices).catch(() => setIndices([]));
    getMoversByCap().then(setMovers).catch(() => {});
    getMarketCapLeaders().then(setCaps).catch(() => setCaps([]));
    getWatchlist()
      .then((xs) => {
        setWatch(xs);
        saveWatchlist(xs.map((x) => x.symbol));
      })
      .catch(() => setWatch([]));
  }, []);

  const list = movers?.[dir][cap] ?? [];

  return (
    <Page>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-x-16 gap-y-14">
        <div className="min-w-0 space-y-14">
          {/* Balance */}
          <div>
            <p className="text-muted-foreground">{hello}{name && `, ${name}`}</p>
            {sum ? (
              <Link href="/portfolio" className="group inline-block mt-2">
                <span className="num big-num block">{rupees(sum.total)}</span>
                <span className="mt-3 flex items-center gap-2">
                  {sum.positions.length > 0 ? (
                    <Change change={sum.dayChange} changePct={sum.dayChangePct} suffix="today" />
                  ) : (
                    <span className="text-muted-foreground">Your portfolio</span>
                  )}
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground" />
                </span>
              </Link>
            ) : (
              <>
                <Skeleton className="h-12 w-60 mt-3" />
                <Skeleton className="h-5 w-44 mt-4" />
              </>
            )}
          </div>

          {/* Indices */}
          {/* Phones: one row that scrolls sideways. Wider screens: a grid that wraps, so every index shows. */}
          <div className="-mx-4 px-4 sm:-mx-6 sm:px-6 overflow-x-auto no-scrollbar md:mx-0 md:px-0 md:overflow-visible">
            <div className="flex divide-x divide-border min-w-max md:min-w-0 md:divide-x-0 md:grid md:grid-cols-[repeat(auto-fill,minmax(176px,1fr))] md:gap-x-6 md:gap-y-5">
              {(indices ?? Array.from({ length: 5 }, () => null)).map((ix, i) => (
                <div key={ix?.name ?? i} className="pr-8 pl-8 first:pl-0 md:px-0">
                  {ix ? (
                    <Link href={indexHref(ix.name) ?? "/stocks"} className="flex items-center gap-4 rounded-xl -mx-2 px-2 py-1 hover:bg-muted/50 transition-colors">
                      {indexByName(ix.name) && <IndexIcon info={indexByName(ix.name)!} size={32} />}
                      <span className="block">
                        <span className="block text-sm text-muted-foreground">{ix.name}</span>
                        <span className="block num text-lg font-semibold mt-1">{price(ix.value)}</span>
                        <Change change={ix.change} changePct={ix.changePct} mode="pct" className="text-sm" />
                      </span>
                    </Link>
                  ) : (
                    <div className="flex items-center gap-4">
                      <Skeleton className="h-8 w-8 shrink-0" />
                      <div className="space-y-2 w-28">
                        <Skeleton className="h-3 w-16" />
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-3 w-12" />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Movers */}
          <Section title="Top movers" action="See all" href="/topmovers">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
              <Segmented
                label="Gainers or losers"
                value={dir}
                onChange={setDir}
                options={[
                  { value: "gainers", label: "Gainers" },
                  { value: "losers", label: "Losers" },
                ]}
              />
              <Segmented
                label="Company size"
                value={cap}
                onChange={setCap}
                options={[
                  { value: "large", label: "Large" },
                  { value: "mid", label: "Mid" },
                  { value: "small", label: "Small" },
                ]}
              />
            </div>
            {!movers ? (
              <RowSkeleton />
            ) : list.length ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10">
                {list.slice(0, 8).map((m) => (
                  <StockRow key={m.symbol} {...m} />
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground py-6">Nothing to show here yet today.</p>
            )}
          </Section>

          {/* Market cap */}
          <Section title="Biggest companies">
            {!caps ? (
              <RowSkeleton />
            ) : (
              <div>
                <div className="hidden md:grid grid-cols-[minmax(0,1fr)_120px_120px_110px] gap-4 text-sm text-muted-foreground pb-2 border-b border-border">
                  <span>Company</span>
                  <span className="text-right">Price</span>
                  <span className="text-right">Today</span>
                  <span className="text-right">Market cap</span>
                </div>
                {caps.slice(0, 10).map((r) => (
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
                ))}
              </div>
            )}
          </Section>
        </div>

        {/* Watchlist */}
        <aside>
          <div className="lg:sticky lg:top-24">
            <Section title="Watchlist" action="Edit" href="/watchlist">
              {!watch ? (
                <RowSkeleton rows={4} />
              ) : watch.length ? (
                watch.slice(0, 8).map((w) => <StockRow key={w.symbol} {...w} name={companyName(w.symbol)} />)
              ) : (
                <Empty title="Nothing here yet" body="Tap the star on any stock to follow it here." action="Explore stocks" href="/stocks" />
              )}
            </Section>
          </div>
        </aside>
      </div>
    </Page>
  );
}
