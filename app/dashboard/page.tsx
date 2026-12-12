"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Page, Section } from "@/app/components/ds/Section";
import { TextTabs } from "@/app/components/ds/TextTabs";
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
  type Point,
  type MarketCapRow,
  type MoversByCap,
  type WatchItem,
} from "@/app/lib/api";
import { summarize, type Summary } from "@/app/lib/portfolio";
import { croreCap, price, rupees } from "@/app/lib/format";
import { username } from "@/app/lib/session";
import { companyName } from "@/app/lib/names";
import { saveWatchlist } from "@/app/lib/watch-cache";
import { INDICES, getIndexDay, indexByName, indexHref, type IndexId } from "@/app/lib/indices";
import { Spark } from "@/app/components/landing/Spark";
import { IndexIcon } from "@/app/components/ds/IndexIcon";
import { cn } from "@/app/lib/utils";
import { InstallPrompt } from "@/app/components/pwa/InstallPrompt";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function DashboardPage() {
  const [name, setName] = useState("");
  const [hello, setHello] = useState("");
  const [sum, setSum] = useState<Summary | null>(null);
  const [indices, setIndices] = useState<IndexQuote[] | null>(null);
  const [indexDays, setIndexDays] = useState<Partial<Record<IndexId, Point[]>>>({});
  const [movers, setMovers] = useState<MoversByCap | null>(null);
  const [caps, setCaps] = useState<MarketCapRow[] | null>(null);
  const [watch, setWatch] = useState<WatchItem[] | null>(null);
  const [cap, setCap] = useState<CapBucket>("large");

  useEffect(() => {
    setName(username());
    setHello(greeting());
    Promise.all([getAccount(0), getProfit().catch(() => null)])
      .then(([a, p]) => setSum(summarize(a, p)))
      .catch(() => {});
    getIndices().then(setIndices).catch(() => setIndices([]));
    // Today's line for each index card; no sign-in or database reads.
    INDICES.forEach((x) => getIndexDay(x.id).then((pts) => setIndexDays((d) => ({ ...d, [x.id]: pts }))));
    getMoversByCap().then(setMovers).catch(() => {});
    getMarketCapLeaders().then(setCaps).catch(() => setCaps([]));
    getWatchlist()
      .then((xs) => {
        setWatch(xs);
        saveWatchlist(xs.map((x) => x.symbol));
      })
      .catch(() => setWatch([]));
  }, []);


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

          {/* Indices: small cards. Phones scroll them sideways; wider screens show all of them in a grid. */}
          <div className="-mx-4 px-4 sm:-mx-6 sm:px-6 overflow-x-auto overscroll-x-contain no-scrollbar snap-x snap-mandatory scroll-px-4 sm:scroll-px-6 md:mx-0 md:px-0 md:overflow-visible">
            <div className="flex gap-3 w-max md:w-auto md:grid md:grid-cols-3">
              {(indices ?? Array.from({ length: 5 }, () => null)).map((ix, i) => {
                const info = ix ? indexByName(ix.name) : undefined;
                const card = "w-[168px] shrink-0 snap-start md:w-auto rounded-[20px] border border-border p-4";
                return ix ? (
                  <Link
                    key={ix.name}
                    href={indexHref(ix.name) ?? "/stocks"}
                    className={cn(card, "flex flex-col gap-3 hover:bg-muted/50 transition-colors")}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {info && <IndexIcon info={info} size={28} />}
                      <span className="text-sm text-muted-foreground truncate">{ix.name}</span>
                    </span>
                    <span className="block">
                      <span className="block num text-lg font-semibold leading-tight">{price(ix.value)}</span>
                      <Change change={ix.change} changePct={ix.changePct} mode="pct" className="text-sm" />
                    </span>
                    {info && !indexDays[info.id] ? (
                      <Skeleton className="h-7 w-full" />
                    ) : (
                      <Spark points={info ? indexDays[info.id] : []} up={ix.change >= 0} height={28} fluid />
                    )}
                  </Link>
                ) : (
                  <div key={i} className={cn(card, "flex flex-col gap-3")}>
                    <span className="flex items-center gap-2.5">
                      <Skeleton className="h-7 w-7 rounded-full shrink-0" />
                      <Skeleton className="h-3 w-16" />
                    </span>
                    <span className="space-y-2">
                      <Skeleton className="h-5 w-24" />
                      <Skeleton className="h-3 w-12" />
                    </span>
                    <Skeleton className="h-7 w-full" />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Movers */}
          <Section title="Top movers" action="See all" href="/topmovers">
            <TextTabs
              className="mb-2"
              label="Company size"
              value={cap}
              onChange={setCap}
              options={[
                { value: "large", label: "Large cap" },
                { value: "mid", label: "Mid cap" },
                { value: "small", label: "Small cap" },
              ]}
            />
            {/* Gainers and losers side by side on laptops, one under the other on phones. */}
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
                      <RowSkeleton rows={4} />
                    ) : list.length ? (
                      list.slice(0, 4).map((m) => <StockRow key={m.symbol} {...m} />)
                    ) : (
                      <p className="text-muted-foreground py-6">Nothing to show here yet today.</p>
                    )}
                  </div>
                );
              })}
            </div>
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
            <InstallPrompt className="mt-10" />
          </div>
        </aside>
      </div>
    </Page>
  );
}
