"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Change } from "@/app/components/ds/Change";
import { PriceChart } from "@/app/components/ds/PriceChart";
import { RollingNumber } from "@/app/components/ds/RollingNumber";
import { StatGrid } from "@/app/components/ds/StatGrid";
import { Section, wrap } from "@/app/components/ds/Section";
import { LinkButton } from "@/app/components/ds/Button";
import { Skeleton } from "@/app/components/ds/Skeleton";
import { marketOpen } from "@/app/components/landing/market";
import type { Candles, Range } from "@/app/lib/api";
import {
  INDICES,
  getIndexCandles,
  getIndexQuotes,
  indexBySlug,
  type IndexId,
  type IndexInfo,
  type IndexQuote,
} from "@/app/lib/indices";
import { price, signed } from "@/app/lib/format";
import { cn } from "@/app/lib/utils";

const REFRESH_MS = 60_000;
const EMPTY: Candles = { "1D": [], "1W": [], "1M": [], "1Y": [] };

export default function IndexPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const info = indexBySlug(decodeURIComponent(slug));

  const [quotes, setQuotes] = useState<Partial<Record<IndexId, IndexQuote>> | null>(null);
  const [failed, setFailed] = useState(false);
  const [candles, setCandles] = useState<Candles | null>(null);
  const [range, setRange] = useState<Range>("1D");
  const [hover, setHover] = useState<{ t: number; v: number } | null>(null);

  useEffect(() => {
    if (!info) return;
    let alive = true;
    const load = (first: boolean) => {
      getIndexQuotes()
        .then((q) => alive && (setQuotes(q), setFailed(!q[info.id])))
        .catch(() => alive && first && setFailed(true));
      getIndexCandles(info.id)
        .then((c) => alive && setCandles(c))
        .catch(() => alive && first && setCandles(EMPTY));
    };
    load(true);
    // While the market's open, keep the level and today's line current.
    const t = setInterval(() => marketOpen() && load(false), REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [info]);

  if (!info) {
    return (
      <div className="px-4 py-24 text-center">
        <p className="font-display text-2xl font-semibold">We don&apos;t have that index</p>
        <p className="text-muted-foreground mt-2">Foursight follows the Nifty 50, the Sensex and a few other indices.</p>
        <LinkButton href="/indices/nifty-50" variant="secondary" className="mt-6">
          Open the Nifty 50
        </LinkButton>
      </div>
    );
  }

  const quote = quotes?.[info.id];

  if (failed && !quote) {
    return (
      <div className="px-4 py-24 text-center">
        <p className="font-display text-2xl font-semibold">The {info.name} isn&apos;t loading right now</p>
        <p className="text-muted-foreground mt-2">Its level comes from the market data feed. Try again in a minute.</p>
        <LinkButton href="/stocks" variant="secondary" className="mt-6">
          Explore stocks
        </LinkButton>
      </div>
    );
  }

  // While scrubbing the chart, the big number follows the finger.
  const shown = hover?.v ?? quote?.value ?? 0;
  const pts = candles?.[range] ?? [];
  const from = range === "1D" ? quote?.prevClose ?? undefined : pts[0]?.[1];
  const delta = from != null ? shown - from : quote?.change ?? 0;
  const deltaPct = from ? (delta / from) * 100 : quote?.changePct ?? 0;
  const label = hover ? "" : { "1D": "today", "1W": "past week", "1M": "past month", "1Y": "past year" }[range];

  const hasRange = quote?.high != null && quote?.low != null && quote.high > quote.low;
  const dayPos = hasRange ? ((quote!.value - quote!.low!) / (quote!.high! - quote!.low!)) * 100 : 50;
  const others = INDICES.filter((i) => i.id !== info.id);

  return (
    <div className={cn(wrap, "pt-4 md:pt-8 pb-12")}>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-x-16 gap-y-12">
        <div className="min-w-0">
          <div className="flex items-center mb-6">
            <Link href="/stocks" className="hit inline-flex items-center gap-1 -ml-2 h-9 pl-1 pr-3 rounded-full text-sm text-muted-foreground hover:bg-muted">
              <ChevronLeft className="h-4 w-4" /> Explore
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <Badge info={info} size={44} />
            <div className="min-w-0">
              <h1 className="font-semibold text-lg leading-tight truncate">{info.name}</h1>
              <p className="text-sm text-muted-foreground">Index · {info.exchange}</p>
            </div>
          </div>

          <div className="mt-5 min-h-[88px]">
            {quote ? (
              <>
                <RollingNumber value={price(shown)} className="num big-num block" />
                <Change change={delta} changePct={deltaPct} unit="points" suffix={label} className="mt-3 block text-base" />
              </>
            ) : (
              <>
                <Skeleton className="h-11 w-56" />
                <Skeleton className="h-5 w-40 mt-4" />
              </>
            )}
          </div>

          <PriceChart
            className="mt-6"
            data={candles}
            range={range}
            onRange={(r) => {
              setRange(r);
              setHover(null);
            }}
            prevClose={quote?.prevClose ?? undefined}
            onHover={setHover}
            allowCandles
          />

          <div className="mt-14 space-y-14">
            <Section title="Today">
              {quote && hasRange && (
                <div className="mb-6">
                  <div className="flex justify-between text-sm text-muted-foreground mb-2">
                    <span>Low <span className="num text-foreground">{price(quote.low)}</span></span>
                    <span>High <span className="num text-foreground">{price(quote.high)}</span></span>
                  </div>
                  <div className="relative h-1.5 bg-muted">
                    <div className="absolute inset-y-0 left-0 bg-brand/40" style={{ width: `${dayPos}%` }} />
                    <span className="absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 bg-brand" style={{ left: `${dayPos}%` }} />
                  </div>
                </div>
              )}
              <StatGrid
                items={[
                  { label: "Open", value: quote?.open != null ? price(quote.open) : "–" },
                  { label: "Previous close", value: quote?.prevClose != null ? price(quote.prevClose) : "–" },
                  { label: "Day change", value: quote ? `${signed(quote.change)} pts` : "–" },
                ]}
                cols={3}
              />
              <p className="mt-6 text-sm text-muted-foreground">
                Levels are in points, not rupees. An index can&apos;t be bought on its own
                {info.etf ? (
                  <>
                    , but you can practise with{" "}
                    <Link href={`/stocks/${info.etf}`} className="hit text-brand font-semibold hover:underline underline-offset-4">
                      {info.etf}
                    </Link>
                    , an ETF that tracks it.
                  </>
                ) : (
                  "."
                )}
              </p>
            </Section>
          </div>
        </div>

        <aside className="min-w-0">
          <div className="lg:sticky lg:top-24">
            <Section title="Other indices">
              {others.map((o) => {
                const q = quotes?.[o.id];
                return (
                  <Link
                    key={o.id}
                    href={`/indices/${o.slug}`}
                    className="flex items-center gap-3 py-3 -mx-3 px-3 rounded-2xl hover:bg-muted/60 transition-colors"
                  >
                    <Badge info={o} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold truncate">{o.name}</span>
                      <span className="block text-sm text-muted-foreground">{o.exchange}</span>
                    </span>
                    <span className="text-right shrink-0">
                      {q ? (
                        <>
                          <span className="num block font-semibold">{price(q.value)}</span>
                          <Change change={q.change} changePct={q.changePct} mode="pct" className="text-sm" />
                        </>
                      ) : quotes ? (
                        <span className="text-sm text-muted-foreground">–</span>
                      ) : (
                        <span className="block space-y-1.5">
                          <Skeleton className="h-4 w-20 ml-auto" />
                          <Skeleton className="h-3 w-12 ml-auto" />
                        </span>
                      )}
                    </span>
                  </Link>
                );
              })}
            </Section>
          </div>
        </aside>
      </div>
    </div>
  );
}

/** Round badge with a short label, in the same neutral style as a stock without a logo. */
function Badge({ info, size }: { info: IndexInfo; size: number }) {
  return (
    <span
      aria-hidden
      className="inline-grid place-items-center rounded-full shrink-0 bg-muted text-muted-foreground font-display font-semibold"
      style={{ width: size, height: size, fontSize: size * 0.34 }}
    >
      {info.badge}
    </span>
  );
}
