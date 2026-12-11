"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Page, Section } from "@/app/components/ds/Section";
import { StockRow } from "@/app/components/ds/StockRow";
import { RowSkeleton } from "@/app/components/ds/Skeleton";
import { getMovers, type Movers } from "@/app/lib/api";

function Explore() {
  const params = useSearchParams();
  const router = useRouter();
  const [movers, setMovers] = useState<Movers | null>(null);

  // Old links to /stocks?search=… go to the new search with the same words.
  const old = params.get("search");
  useEffect(() => {
    if (old) router.replace(`/search?q=${encodeURIComponent(old)}`);
  }, [old, router]);
  useEffect(() => {
    getMovers(8).then(setMovers).catch(() => {});
  }, []);

  return (
    <Page>
      <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight mb-6">Explore</h1>
      <Link
        href="/search"
        scroll={false}
        className="flex items-center gap-3 h-14 max-w-2xl rounded-full bg-muted px-5 text-muted-foreground hover:text-foreground transition-colors"
      >
        <Search className="h-5 w-5 shrink-0" />
        <span className="flex-1 text-base">Search stocks, like Infosys or TCS</span>
      </Link>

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
