"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { onSearchLinkClick, warmSearch } from "@/app/components/search/open";
import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Page, Section } from "@/app/components/ds/Section";
import { StockRow } from "@/app/components/ds/StockRow";
import { RowSkeleton } from "@/app/components/ds/Skeleton";
import { LoadError } from "@/app/components/ds/LoadError";
import { getMovers, type Movers } from "@/app/lib/api";

function Explore() {
  const params = useSearchParams();
  const router = useRouter();
  const [movers, setMovers] = useState<Movers | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Old links to /stocks?search=… go to the new search with the same words.
  const old = params.get("search");
  useEffect(() => {
    if (old) router.replace(`/search?q=${encodeURIComponent(old)}`);
  }, [old, router]);
  useEffect(() => {
    setFailed(false);
    getMovers(8).then(setMovers).catch(() => setFailed(true));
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

      {failed && !movers ? (
        <div className="mt-12">
          <LoadError what="today's movers" onRetry={() => setAttempt((n) => n + 1)} />
        </div>
      ) : (
        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-12">
          <Section title="Gaining today" action="See all" href="/topmovers">
            {movers ? movers.gainers.map((m) => <StockRow key={m.symbol} {...m} />) : <RowSkeleton />}
          </Section>
          <Section title="Falling today" action="See all" href="/topmovers">
            {movers ? movers.losers.map((m) => <StockRow key={m.symbol} {...m} />) : <RowSkeleton />}
          </Section>
          {movers?.volume.length ? (
            <Section title="Most traded" className="md:col-span-2">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16">
                {movers.volume.map((m) => (
                  <StockRow key={m.symbol} {...m} />
                ))}
              </div>
            </Section>
          ) : null}
        </div>
      )}
    </Page>
  );
}

export default function StocksPage() {
  return (
    <Suspense>
      <Explore />
    </Suspense>
  );
}
