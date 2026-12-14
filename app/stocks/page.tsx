"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { onSearchLinkClick, warmSearch } from "@/app/components/search/open";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Page, Section } from "@/app/components/ds/Section";
import { StockRow } from "@/app/components/ds/StockRow";
import { RowSkeleton } from "@/app/components/ds/Skeleton";
import { LoadError } from "@/app/components/ds/LoadError";
import { getIndices, getMarketCapLeaders, getMovers, type IndexQuote, type MarketCapRow, type Movers, type Point } from "@/app/lib/api";
import { IndexCards } from "@/app/components/ds/IndexCards";
import { MarketMap } from "@/app/components/explore/MarketMap";
import { INDICES, getIndexDay, type IndexId } from "@/app/lib/indices";

// How many rows each list shows. Skeletons hold space for exactly this many, so nothing moves.
const MOVERS = 8;
const BIGGEST = 8;

function Explore() {
  const router = useRouter();
  const [movers, setMovers] = useState<Movers | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [indices, setIndices] = useState<IndexQuote[] | null>(null);
  const [days, setDays] = useState<Partial<Record<IndexId, Point[]>>>({});
  const [biggest, setBiggest] = useState<MarketCapRow[] | null>(null);

  // Old links to /stocks?search=… go to the new search with the same words. Read from the
  // address after mount, not with useSearchParams: that needs a Suspense boundary, which made the
  // first paint an empty page (the footer jumped as the page filled in).
  useEffect(() => {
    const old = new URLSearchParams(window.location.search).get("search");
    if (old) router.replace(`/search?q=${encodeURIComponent(old)}`);
  }, [router]);
  useEffect(() => {
    getIndices().then(setIndices).catch(() => setIndices([]));
    INDICES.forEach((x) => getIndexDay(x.id).then((pts) => setDays((d) => ({ ...d, [x.id]: pts }))).catch(() => {}));
    getMarketCapLeaders().then((r) => setBiggest(r.slice(0, BIGGEST))).catch(() => setBiggest([]));
  }, []);
  useEffect(() => {
    setFailed(false);
    getMovers(MOVERS).then(setMovers).catch(() => setFailed(true));
  }, [attempt]);

  return (
    <Page>
      <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight mb-6">Explore</h1>
      <Link
        href="/search"
        scroll={false}
        prefetch={false}
        onClick={onSearchLinkClick}
        onPointerEnter={warmSearch}
        onPointerDown={warmSearch}
        className="flex items-center gap-3 h-14 max-w-2xl rounded-full bg-muted px-5 text-muted-foreground hover:text-foreground transition-colors"
      >
        <Search className="h-5 w-5 shrink-0" />
        <span className="flex-1 text-base">Search stocks, like Infosys or TCS</span>
      </Link>

      {indices?.length !== 0 && <IndexCards className="mt-10" indices={indices} days={days} layout="row" />}

      <MarketMap className="mt-12" />

      {failed && !movers ? (
        <div className="mt-12">
          <LoadError what="today's movers" onRetry={() => setAttempt((n) => n + 1)} />
        </div>
      ) : (
        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-12">
          <Section title="Gaining today" action="See all" href="/topmovers">
            {movers ? movers.gainers.map((m) => <StockRow key={m.symbol} {...m} />) : <RowSkeleton rows={MOVERS} />}
          </Section>
          <Section title="Falling today" action="See all" href="/topmovers">
            {movers ? movers.losers.map((m) => <StockRow key={m.symbol} {...m} />) : <RowSkeleton rows={MOVERS} />}
          </Section>
          {!movers || movers.volume.length ? (
            <Section title="Most traded" className="md:col-span-2">
              {movers ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16">
                  {movers.volume.map((m) => (
                    <StockRow key={m.symbol} {...m} />
                  ))}
                </div>
              ) : (
                <RowSkeleton rows={MOVERS} className="grid grid-cols-1 md:grid-cols-2 gap-x-16" />
              )}
            </Section>
          ) : null}
          {biggest === null || biggest.length ? (
            <Section title="Biggest companies" className="md:col-span-2">
              {biggest ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16">
                  {biggest.map((m) => (
                    <StockRow key={m.symbol} symbol={m.symbol} ltp={m.ltp} change={m.change} changePct={m.changePct} />
                  ))}
                </div>
              ) : (
                <RowSkeleton rows={BIGGEST} className="grid grid-cols-1 md:grid-cols-2 gap-x-16" />
              )}
            </Section>
          ) : null}
        </div>
      )}
    </Page>
  );
}

export default function StocksPage() {
  return <Explore />;
}
