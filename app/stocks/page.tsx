"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Page, Section } from "@/app/components/ds/Section";
import { StockRow, titleCase } from "@/app/components/ds/StockRow";
import { RowSkeleton } from "@/app/components/ds/Skeleton";
import { symbols } from "@/app/components/symbols";
import { getMovers, type Movers } from "@/app/lib/api";

function Explore() {
  const params = useSearchParams();
  const router = useRouter();
  const initial = params.get("search") ?? "";
  const [q, setQ] = useState(initial);
  const [movers, setMovers] = useState<Movers | null>(null);

  useEffect(() => setQ(initial), [initial]);
  useEffect(() => {
    getMovers(8).then(setMovers).catch(() => {});
  }, []);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    // Exact symbol or company name first, then prefixes, then anything that contains the query.
    const name = (x: any) => x["Company Name"].toLowerCase().replace(/\s+(limited|ltd\.?)$/, "");
    const rank = (x: any) => {
      const sym = x.Scrip.toLowerCase();
      const n = name(x);
      if (sym === s || n === s) return 0;
      if (sym.startsWith(s)) return 1;
      if (n.startsWith(s)) return 2;
      return 3;
    };
    return symbols
      .filter((x: any) => x.Scrip.toLowerCase().includes(s) || x["Company Name"].toLowerCase().includes(s))
      .sort((a: any, b: any) => rank(a) - rank(b))
      .slice(0, 50);
  }, [q]);

  return (
    <Page className="max-w-4xl">
      <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight mb-6">Explore</h1>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          router.replace(`/stocks?search=${encodeURIComponent(q.trim())}`);
        }}
        className="flex items-center gap-3 h-14 rounded-full bg-muted px-5 focus-within:ring-2 focus-within:ring-brand/40"
      >
        <Search className="h-5 w-5 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Company or symbol, like Infosys or TCS"
          aria-label="Search stocks"
          className="flex-1 bg-transparent outline-none text-base placeholder:text-muted-foreground"
        />
      </form>

      {q.trim() ? (
        <div className="mt-8">
          <p className="text-sm text-muted-foreground mb-2">
            {results.length === 50 ? "Top 50 matches" : `${results.length} ${results.length === 1 ? "match" : "matches"}`}
          </p>
          {results.length ? (
            results.map((r: any) => <StockRow key={r.Scrip} symbol={r.Scrip} name={titleCase(r["Company Name"])} right={<span />} />)
          ) : (
            <p className="py-10 text-center text-muted-foreground">No stocks match &ldquo;{q}&rdquo;. Try the company&apos;s name or its NSE symbol.</p>
          )}
        </div>
      ) : (
        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-12">
          <Section title="Gaining today" action="See all" href="/topmovers">
            {movers ? movers.gainers.map((m) => <StockRow key={m.symbol} {...m} name={titleCase(m.name)} />) : <RowSkeleton />}
          </Section>
          <Section title="Falling today" action="See all" href="/topmovers">
            {movers ? movers.losers.map((m) => <StockRow key={m.symbol} {...m} name={titleCase(m.name)} />) : <RowSkeleton />}
          </Section>
          {movers?.volume.length ? (
            <Section title="Most traded" className="md:col-span-2">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16">
                {movers.volume.map((m) => (
                  <StockRow key={m.symbol} {...m} name={titleCase(m.name)} />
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
