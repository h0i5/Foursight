"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Minus, Plus } from "lucide-react";
import { LinkButton, buttonClass } from "@/app/components/ds/Button";
import { Avatar } from "@/app/components/ds/Avatar";
import { Change } from "@/app/components/ds/Change";
import { Skeleton, SkeletonText } from "@/app/components/ds/Skeleton";
import { PriceChart } from "@/app/components/ds/PriceChart";
import { RollingNumber } from "@/app/components/ds/RollingNumber";
import { titleCase } from "@/app/lib/text";
import { FAQ } from "@/app/lib/faq";
import { haptic } from "@/app/lib/haptics";
import { wrap } from "@/app/components/ds/Section";
import { Spark } from "@/app/components/landing/Spark";
import { PixelHills } from "@/app/components/landing/pixel";
import { marketOpen } from "@/app/components/landing/market";
import {
  getCandles,
  getIndices,
  getMarketCapLeaders,
  getMovers,
  type Candles,
  type IndexQuote,
  type MarketCapRow,
  type Mover,
  type Point,
  type Range,
} from "@/app/lib/api";
import { price, rupees } from "@/app/lib/format";
import { cn } from "@/app/lib/utils";
import { saveTriedTrade } from "@/app/lib/tried-trade";
import { INDICES, getIndexDay, type IndexId } from "@/app/lib/indices";
import { IndexCards } from "@/app/components/ds/IndexCards";

const REFRESH_MS = 60_000;
const START_CASH = 250000;
// An ETF that tracks the Nifty 50. Its intraday line draws the hills.
const HILLS_SYMBOL = "NIFTYBEES";

function useLive() {
  const [leaders, setLeaders] = useState<MarketCapRow[] | null>(null);
  const [indices, setIndices] = useState<IndexQuote[] | null>(null);
  const [movers, setMovers] = useState<Mover[] | null>(null);
  const [hills, setHills] = useState<Point[]>([]);
  const [sparks, setSparks] = useState<Record<string, Point[]>>({});
  const [days, setDays] = useState<Partial<Record<IndexId, Point[]>>>({});
  const [open, setOpen] = useState(true);

  useEffect(() => {
    let alive = true;
    async function load() {
      getIndices().then((x) => alive && setIndices(x)).catch(() => alive && setIndices([]));
      INDICES.forEach((x) =>
        getIndexDay(x.id)
          .then((pts) => alive && setDays((d) => ({ ...d, [x.id]: pts })))
          .catch(() => alive && setDays((d) => ({ ...d, [x.id]: d[x.id] ?? [] }))),
      );
      getCandles(HILLS_SYMBOL)
        .then((c) => alive && setHills(c["1D"].length > 8 ? c["1D"] : c["1W"]))
        .catch(() => {});
      const lead = await getMarketCapLeaders().catch(() => [] as MarketCapRow[]);
      if (!alive) return;
      setLeaders(lead);
      const m = await getMovers(10).catch(() => null);
      if (!alive || !m) return setMovers((x) => x ?? []);
      const all = [...m.gainers, ...m.losers];
      // The five biggest moves today, up or down.
      const five = [...all].sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct)).slice(0, 5);
      setMovers(five);
      five.forEach((f) =>
        getCandles(f.symbol)
          .then((c) => alive && setSparks((s) => ({ ...s, [f.symbol]: c["1D"].length > 1 ? c["1D"] : c["1W"] })))
          .catch(() => alive && setSparks((s) => ({ ...s, [f.symbol]: s[f.symbol] ?? [] })))
      );
    }
    // Refresh only while someone can see the page and prices can move: a hidden tab, or a
    // closed market after the first load, would only spend requests on the same numbers.
    let loaded = false;
    const tick = () => {
      const isOpen = marketOpen();
      setOpen(isOpen);
      if (document.hidden || (loaded && !isOpen)) return;
      loaded = true;
      load();
    };
    const onVisible = () => {
      if (!document.hidden && (!loaded || marketOpen())) tick();
    };
    tick();
    const t = setInterval(tick, REFRESH_MS);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return { leaders, indices, days, movers, hills, sparks, open };
}

export default function Landing() {
  const live = useLive();
  return (
    <div className="overflow-x-clip">
      <HeroTry live={live} />
      <Market live={live} />
      <Also />
      <Faq />
      <Closing live={live} />
    </div>
  );
}

type Live = ReturnType<typeof useLive>;

function Wrap({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn(wrap, className)}>{children}</div>;
}

function H2({ children, className }: { children: React.ReactNode; className?: string }) {
  return <h2 className={cn("font-display text-4xl md:text-5xl font-semibold tracking-tight", className)}>{children}</h2>;
}

/**
 * Edge to edge on phones and tablets. On wide screens the scene sits in the
 * page column with rounded corners: stretched across a big monitor, its fixed
 * height cropped away the sky, the moon and the critter.
 */
function SceneFrame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("lg:max-w-6xl lg:mx-auto lg:px-8", className)}>
      <div className="lg:rounded-3xl lg:overflow-hidden">{children}</div>
    </div>
  );
}

/* ─── Closing scene ───────────────────────────────────────────────────── */

function Closing({ live }: { live: Live }) {
  return (
    <section>
      <Wrap className="pt-24 md:pt-32 text-center">
        <H2 className="md:text-6xl max-w-3xl mx-auto">Sign up when you&apos;re ready</H2>
        <LinkButton href="/signup" size="lg" className="mt-10 px-8">
          Sign up <ArrowRight className="h-4 w-4" />
        </LinkButton>
      </Wrap>
      <SceneFrame className="mt-16">
        <PixelHills points={live.hills} awake={live.open} dusk className="h-[200px] md:h-[320px]" />
      </SceneFrame>
    </section>
  );
}

/* ─── The market right now ───────────────────────────────────────────── */

function Market({ live }: { live: Live }) {
  return (
    <section id="market" className="py-20 md:py-28 scroll-mt-16">
      <Wrap>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">The market right now</h2>
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className={cn("h-2 w-2 rounded-full", live.open ? "bg-positive" : "bg-muted-foreground")} />
            {live.open ? "Updates every minute" : "Last prices, the market's closed"}
          </span>
        </div>

        {/* Every index we follow, as the dashboard's small cards: phones scroll them sideways. */}
        <IndexCards className="mt-10" indices={live.indices} days={live.days} layout="row" />

        <div className="mt-12">
          <div className="hidden md:grid grid-cols-[minmax(0,1fr)_120px_140px_110px] gap-6 text-sm text-muted-foreground pb-3">
            <span>Biggest moves today</span>
            <span />
            <span className="text-right">Price</span>
            <span className="text-right">Change</span>
          </div>
          {(live.movers ?? Array.from({ length: 5 }, () => null)).map((m, i) =>
            m ? (
              <Link
                key={m.symbol}
                href={`/stocks/${encodeURIComponent(m.symbol)}`}
                className="grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_120px_140px_110px] gap-6 items-center py-4 row-bleed row-hover"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Avatar symbol={m.symbol} name={m.name} />
                  <span className="min-w-0">
                    <span className="block font-semibold truncate">{titleCase(m.name)}</span>
                    <span className="block text-sm text-muted-foreground">{m.symbol}</span>
                  </span>
                </span>
                <span className="hidden md:block">
                  <Spark points={live.sparks[m.symbol]} up={m.change >= 0} />
                </span>
                <span className="num font-semibold text-right">
                  ₹{price(m.ltp)}
                  <Change change={m.change} changePct={m.changePct} mode="pct" className="md:hidden block text-sm font-normal" />
                </span>
                <Change change={m.change} changePct={m.changePct} mode="pct" className="hidden md:block text-right" />
              </Link>
            ) : (
              // Same boxes and line heights as a loaded row.
              <div key={i} aria-hidden className="grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_120px_140px_110px] gap-6 items-center py-4 -mx-4 px-4">
                <span className="flex items-center gap-3 min-w-0">
                  <span className="h-10 w-10 shrink-0 rounded-full bg-muted animate-pulse" />
                  <span className="min-w-0 flex-1">
                    <SkeletonText className="font-semibold" bar="w-40" />
                    <SkeletonText className="text-sm" bar="w-20" />
                  </span>
                </span>
                <span className="hidden md:block" />
                <span className="flex flex-col items-end">
                  <SkeletonText className="num font-semibold" bar="w-20" />
                  <SkeletonText className="md:hidden text-sm" bar="w-12" />
                </span>
                <SkeletonText className="hidden md:block text-right" bar="w-12" />
              </div>
            )
          )}
          {live.movers && live.movers.length === 0 && (
            <p className="py-8 text-muted-foreground">Prices aren&apos;t loading right now. Try again in a minute.</p>
          )}
        </div>
        <Link href="/stocks" className="hit mt-8 inline-flex items-center gap-2 font-semibold text-brand hover:underline underline-offset-4">
          See all 2,000+ stocks <ArrowRight className="h-4 w-4" />
        </Link>
      </Wrap>
    </section>
  );
}

/* ─── Questions ───────────────────────────────────────────────────────── */

function Faq() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section className="py-20 md:py-28">
      <Wrap className="grid grid-cols-1 md:grid-cols-[0.8fr_1.2fr] gap-10">
        <h2 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">Questions</h2>
        <div>
          {FAQ.map(([q, a], i) => {
            const on = open === i;
            return (
              <div key={q}>
                <h3>
                  <button
                    type="button"
                    id={`faq-q-${i}`}
                    aria-expanded={on}
                    aria-controls={`faq-a-${i}`}
                    onClick={() => {
                      haptic("select");
                      setOpen(on ? null : i);
                    }}
                    className="w-full flex items-center justify-between gap-6 py-6 text-left text-xl font-medium"
                  >
                    {q}
                    <span
                      className={cn(
                        "h-9 w-9 shrink-0 grid place-items-center rounded-full bg-muted transition-transform duration-[250ms] ease-out",
                        on && "rotate-45"
                      )}
                    >
                      <Plus className="h-4 w-4" />
                    </span>
                  </button>
                </h3>
                {/* Grid rows 0fr to 1fr animates the height to fit whatever the answer needs. */}
                <div
                  id={`faq-a-${i}`}
                  role="region"
                  aria-labelledby={`faq-q-${i}`}
                  inert={!on}
                  className="grid transition-[grid-template-rows] duration-[250ms] ease-out"
                  style={{ gridTemplateRows: on ? "1fr" : "0fr" }}
                >
                  <div className="overflow-hidden">
                    <p
                      className={cn(
                        "pb-6 -mt-2 text-muted-foreground text-lg leading-relaxed max-w-xl transition-[opacity,transform] duration-[250ms] ease-out",
                        on ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-1"
                      )}
                    >
                      {a}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Wrap>
    </section>
  );
}

/* ─── The hero: a practice trade, then a few plain lines ─────────────── */

/** Accounts on Foursight, rounded down. */
const PEOPLE = "2,100";

function Proof({ className }: { className?: string }) {
  return (
    <p className={cn("text-sm text-muted-foreground", className)}>
      Free and open source. About {PEOPLE} people have signed up so far.
    </p>
  );
}

const ALSO: [string, React.ReactNode][] = [
  ["Orders after hours", "Place one when the market's closed and it fills at 9:16 AM the next trading day."],
  ["Booked and open profit", "Closed trades and open ones are counted separately."],
  ["CSV export", "Download your order history."],
  ["MCP server", "An AI assistant can look up NSE prices through it."],
  ["Add to home screen", "On a phone, it opens like an app."],
  [
    "Open source",
    <>
      MIT licence. The code is{" "}
      <a href="https://github.com/h0i5/foursight" target="_blank" rel="noopener noreferrer" className="text-brand font-semibold hover:underline underline-offset-4">
        on GitHub
      </a>
      .
    </>,
  ],
];

/** The smaller features, as plain text: no cards, no icons. */
function Also() {
  return (
    <section className="py-20 md:py-28">
      <Wrap className="grid grid-cols-1 md:grid-cols-[0.8fr_1.2fr] gap-10">
        <H2>Also in Foursight</H2>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-12 gap-y-9">
          {ALSO.map(([t, d]) => (
            <div key={t}>
              <dt className="text-lg font-semibold">{t}</dt>
              <dd className="mt-1.5 text-muted-foreground leading-relaxed">{d}</dd>
            </div>
          ))}
        </dl>
      </Wrap>
    </section>
  );
}

/** One line about the Nifty 50 today, live while the market's open. */
function NiftyLine({ live, className }: { live: Live; className?: string }) {
  const n = live.indices?.find((i) => i.name === "Nifty 50");
  const up = (n?.changePct ?? 0) >= 0;
  const amount = n ? `${Math.abs(n.changePct).toFixed(2)}%` : "";
  return (
    <p className={cn("flex items-center gap-2 text-sm text-muted-foreground min-h-5", className)}>
      <span className={cn("h-2 w-2 rounded-full shrink-0", live.open ? "bg-positive" : "bg-muted-foreground")} />
      {n ? (
        live.open ? (
          <>Nifty 50 is <span className={up ? "text-positive" : "text-negative"}>{up ? "up" : "down"} {amount}</span> right now</>
        ) : (
          <>Nifty 50 closed <span className={up ? "text-positive" : "text-negative"}>{up ? "up" : "down"} {amount}</span> in its last session</>
        )
      ) : (
        <Skeleton className="inline-block h-3.5 w-56" />
      )}
    </p>
  );
}

/** Hero that is a working trade: pick a stock, pick a size, buy it, before any sign-up. */
function HeroTry({ live }: { live: Live }) {
  return (
    <section className="pt-6 md:pt-20 pb-16 md:pb-24">
      <Wrap className="grid grid-cols-1 md:grid-cols-[1fr_minmax(0,440px)] gap-8 md:gap-16 items-center">
        <div>
          <NiftyLine live={live} />
          <h1 className="mt-4 md:mt-6 font-display text-[clamp(2.25rem,10.5vw,2.75rem)] leading-[1.04] sm:text-6xl lg:text-[72px] font-semibold tracking-tight">
            Try a <span className="text-brand">practice trade</span>
          </h1>
          <p className="mt-4 md:mt-6 text-lg md:text-xl text-muted-foreground max-w-lg leading-relaxed">
            Buy and sell NSE stocks at live prices, with ₹2.5 lakh of pretend money.
          </p>
          <Proof className="mt-4 md:mt-6" />
        </div>
        <TryCard live={live} />
      </Wrap>
    </section>
  );
}

function TryCard({ live }: { live: Live }) {
  const picks = (live.leaders ?? []).slice(0, 4);
  const [chosen, setChosen] = useState<string | null>(null);
  const cur = picks.find((p) => p.symbol === chosen) ?? picks[0];
  const [qty, setQty] = useState(5);
  const [done, setDone] = useState(false);
  const [charts, setCharts] = useState<Record<string, Candles>>({});
  const [range, setRange] = useState<Range>("1D");
  const symbol = cur?.symbol;
  useEffect(() => {
    if (!symbol || charts[symbol]) return;
    getCandles(symbol)
      .then((c) => setCharts((x) => ({ ...x, [symbol]: c })))
      .catch(() => {});
  }, [symbol, charts]);
  if (!cur) return <TryCardLoading />;
  const most = Math.max(1, Math.min(99, Math.floor(START_CASH / cur.ltp)));
  const step = "h-11 w-11 grid place-items-center rounded-full bg-background hover:bg-background/70 disabled:opacity-40";
  return (
    <div className="w-full rounded-[28px] bg-muted/60 p-5 md:p-6 min-w-0">
      <div className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1 no-scrollbar" role="tablist" aria-label="Pick a stock">
        {picks.map((p) => (
          <button
            key={p.symbol}
            type="button"
            role="tab"
            aria-selected={p.symbol === cur.symbol}
            onClick={() => {
              haptic("select");
              setChosen(p.symbol);
              setDone(false);
            }}
            className={cn(
              // Inside a fully round chip the logo tile rounds a little more, so its corners follow the chip's.
              "h-10 shrink-0 rounded-full pl-1.5 pr-3.5 flex items-center gap-2 text-sm font-semibold transition-colors [--tile-radius:40%]",
              p.symbol === cur.symbol ? "bg-brand/10 text-brand" : "bg-background text-muted-foreground hover:text-foreground"
            )}
          >
            <Avatar symbol={p.symbol} name={p.name} size={26} />
            {p.symbol}
          </button>
        ))}
      </div>
      <div className="mt-6 text-sm font-semibold">{titleCase(cur.name)}</div>
      <div className="num text-[32px] leading-none font-semibold tracking-tight mt-2">₹{price(cur.ltp)}</div>
      <Change change={cur.change} changePct={cur.changePct} suffix={live.open ? "today" : "at close"} className="text-sm mt-2 block" />
      <PriceChart className="mt-3" data={charts[cur.symbol] ?? null} range={range} onRange={setRange} height={150} />
      {done ? (
        <div className="mt-6">
          <p className="text-lg font-semibold">
            You bought {Math.min(qty, most)} {cur.symbol} for {rupees(cur.ltp * Math.min(qty, most))}.
          </p>
          <p className="mt-1.5 text-muted-foreground">Sign up to keep it in your account.</p>
          <div className="mt-5 flex gap-3">
            <LinkButton href="/signup" size="lg" className="flex-1" onClick={() => saveTriedTrade(cur.symbol, Math.min(qty, most))}>
              Keep this trade
            </LinkButton>
            <button type="button" onClick={() => setDone(false)} className={buttonClass("secondary", "lg")}>
              Try another
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-6 flex items-center justify-between">
            <button type="button" aria-label="One share fewer" className={step} disabled={qty <= 1} onClick={() => setQty((n) => Math.max(1, n - 1))}>
              <Minus className="h-4 w-4" />
            </button>
            <span className="text-center">
              <RollingNumber value={String(Math.min(qty, most))} className="num block text-[40px] leading-none font-semibold tracking-tight" />
              <span className="text-xs text-muted-foreground">shares</span>
            </span>
            <button type="button" aria-label="One share more" className={step} disabled={qty >= most} onClick={() => setQty((n) => Math.min(most, n + 1))}>
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              haptic("success");
              setDone(true);
            }}
            className={buttonClass("primary", "lg", "mt-6 w-full")}
          >
            Buy for <RollingNumber value={rupees(cur.ltp * Math.min(qty, most))} className="num" />
          </button>
          <p className="mt-3 text-center text-xs text-muted-foreground">Pretend money. No account needed.</p>
        </>
      )}
    </div>
  );
}

/** TryCard before the prices arrive: the same boxes, line for line, so the hero beside it never moves. */
function TryCardLoading() {
  return (
    <div aria-hidden className="w-full rounded-[28px] bg-muted/60 p-5 md:p-6 min-w-0">
      <div className="flex gap-2 overflow-hidden -mx-1 px-1 pb-1">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="h-10 w-32 shrink-0 rounded-full bg-background" />
        ))}
      </div>
      <SkeletonText className="mt-6 text-sm font-semibold" bar="w-40" />
      <SkeletonText className="num text-[32px] leading-none font-semibold tracking-tight mt-2" bar="w-44" />
      <SkeletonText className="text-sm mt-2" bar="w-40" />
      <PriceChart className="mt-3" data={null} range="1D" onRange={() => {}} height={150} />
      <div className="mt-6 flex items-center justify-between">
        <span className="h-11 w-11 rounded-full bg-background" />
        <span className="text-center">
          <SkeletonText className="num text-[40px] leading-none font-semibold tracking-tight" bar="w-8" />
          <span className="text-xs text-muted-foreground">shares</span>
        </span>
        <span className="h-11 w-11 rounded-full bg-background" />
      </div>
      <span className={buttonClass("secondary", "lg", "mt-6 w-full pointer-events-none")}>&nbsp;</span>
      <p className="mt-3 text-center text-xs text-muted-foreground">Pretend money. No account needed.</p>
    </div>
  );
}
