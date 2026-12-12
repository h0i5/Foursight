"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Minus, Plus } from "lucide-react";
import { FaGithub } from "react-icons/fa";
import { LinkButton, buttonClass } from "@/app/components/ds/Button";
import { Avatar } from "@/app/components/ds/Avatar";
import { Change } from "@/app/components/ds/Change";
import { Skeleton, SkeletonText } from "@/app/components/ds/Skeleton";
import { PriceChart, measured, type Hover } from "@/app/components/ds/PriceChart";
import { RollingNumber } from "@/app/components/ds/RollingNumber";
import { titleCase } from "@/app/lib/text";
import { FAQ } from "@/app/lib/faq";
import { haptic } from "@/app/lib/haptics";
import { wrap } from "@/app/components/ds/Section";
import { Spark } from "@/app/components/landing/Spark";
import { PixelCandles, PixelHills } from "@/app/components/landing/pixel";
import { marketOpen } from "@/app/components/landing/market";
import { Depth } from "@/app/stocks/[...symbol]/parts/Depth";
import {
  getCandles,
  getIndices,
  getMarketCapLeaders,
  getMovers,
  getQuote,
  type Candles,
  type IndexQuote,
  type MarketCapRow,
  type Mover,
  type Point,
  type Quote,
  type Range,
} from "@/app/lib/api";
import { pct, price, rupees, signedRupees } from "@/app/lib/format";
import { cn } from "@/app/lib/utils";
import { INDICES, getIndexDay, type IndexId } from "@/app/lib/indices";
import { IndexCards } from "@/app/components/ds/IndexCards";
import { Segmented } from "@/app/components/ds/Segmented";

const REFRESH_MS = 60_000;
const START_CASH = 250000;
// An ETF that tracks the Nifty 50. Its intraday line draws the hills.
const HILLS_SYMBOL = "NIFTYBEES";

function useLive() {
  const [leaders, setLeaders] = useState<MarketCapRow[] | null>(null);
  const [hero, setHero] = useState<{ quote: Quote; candles: Candles; name: string } | null>(null);
  const [indices, setIndices] = useState<IndexQuote[] | null>(null);
  const [movers, setMovers] = useState<Mover[] | null>(null);
  const [tape, setTape] = useState<Mover[]>([]);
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
      const top = lead[0];
      if (top) {
        Promise.all([getQuote(top.symbol), getCandles(top.symbol)])
          .then(([quote, candles]) => alive && setHero({ quote, candles, name: titleCase(top.name) }))
          .catch(() => {});
      }
      const m = await getMovers(10).catch(() => null);
      if (!alive || !m) return setMovers((x) => x ?? []);
      const all = [...m.gainers, ...m.losers];
      setTape([...all, ...m.volume.filter((v) => !all.some((a) => a.symbol === v.symbol))]);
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

  return { leaders, hero, indices, days, movers, tape, hills, sparks, open };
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

function Lede({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("mt-5 text-lg text-muted-foreground max-w-md leading-relaxed", className)}>{children}</p>;
}

/* ─── Hero ────────────────────────────────────────────────────────────── */

function Hero({ live }: { live: Live }) {
  return (
    <section className="pt-12 md:pt-20 pb-16 md:pb-20">
      <Wrap className="grid grid-cols-1 md:grid-cols-[1.1fr_0.9fr] gap-14 items-center">
        <div>
          <h1 className="font-display text-[clamp(2.25rem,10.5vw,2.75rem)] leading-[1.04] sm:text-6xl lg:text-[76px] font-semibold tracking-tight">
            Trade the real market. <span className="text-brand">Keep your real money.</span>
          </h1>
          <p className="mt-6 text-lg md:text-xl text-muted-foreground max-w-lg leading-relaxed">
            Live NSE prices and ₹2.5 lakh of practice money to trade with. It&apos;s free, and you never add a rupee.
          </p>
          <div className="mt-9 flex flex-col sm:flex-row gap-3">
            <LinkButton href="/signup" size="lg" className="px-7">
              Start with ₹2.5 lakh
            </LinkButton>
            <LinkButton href="#market" size="lg" variant="secondary" className="px-7">
              See today&apos;s market
            </LinkButton>
          </div>
          <Proof className="mt-6" />
        </div>
        <HeroStock live={live} />
      </Wrap>
    </section>
  );
}

/* ─── Scrolling strip of today's movers ───────────────────────────────── */

function Tape({ live }: { live: Live }) {
  // Inside the page column like everything else, with room above and below, fading at both ends.
  if (!live.tape.length) return <div className="h-14 mb-10 md:mb-16" />;
  const row = (dup: boolean) =>
    live.tape.map((m) => (
      <Link
        key={(dup ? "b" : "a") + m.symbol}
        href={`/stocks/${encodeURIComponent(m.symbol)}`}
        tabIndex={dup ? -1 : undefined}
        aria-hidden={dup || undefined}
        className="flex items-center gap-2 px-6 h-14 shrink-0 hover:text-brand"
      >
        <Avatar symbol={m.symbol} size={20} />
        <span className="font-semibold whitespace-nowrap">{m.symbol}</span>
        <span className="num text-muted-foreground whitespace-nowrap">₹{price(m.ltp)}</span>
        <Change change={m.change} changePct={m.changePct} mode="pct" />
      </Link>
    ));
  return (
    <Wrap className="mb-10 md:mb-16">
      <div className="tape-fade overflow-hidden" aria-label="Today's movers">
        <div className="ticker flex w-max text-sm">
          {row(false)}
          {row(true)}
        </div>
      </div>
    </Wrap>
  );
}

/* ─── Pixel landscape drawn from today's NIFTYBEES line ───────────────── */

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

function Scene({ live }: { live: Live }) {
  return (
    <section>
      <SceneFrame>
        <PixelHills points={live.hills} awake={live.open} className="h-[180px] sm:h-[240px] md:h-[300px]" />
      </SceneFrame>
      <Wrap className="py-4 flex items-center gap-2 text-sm text-muted-foreground">
        <span className={cn("h-2 w-2 rounded-full shrink-0", live.open ? "bg-positive" : "bg-muted-foreground")} />
        {live.open
          ? "The market's open, so the little guy's up. The hills are today's chart of NIFTYBEES, the ETF that tracks the Nifty 50."
          : "The market's closed until 9:15 AM, so he's asleep. The hills are the last session of NIFTYBEES, the ETF that tracks the Nifty 50."}
      </Wrap>
    </section>
  );
}

/* ─── Buy ticket ──────────────────────────────────────────────────────── */

function Ticket({ live }: { live: Live }) {
  return (
    <section className="py-20 md:py-28">
      <Wrap className="grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-20 items-center">
        <div>
          <H2>Buy a stock in seconds</H2>
          <Lede>Choose how many shares, check the total and tap Buy. It&apos;s paid from your practice cash, never your bank account.</Lede>
        </div>
        <TicketCard live={live} className="md:justify-self-end" />
      </Wrap>
    </section>
  );
}

function TicketCard({ live, className }: { live: Live; className?: string }) {
  const h = live.hero;
  const [qty, setQty] = useState(5);
  // No more than the practice cash can pay for.
  const most = h ? Math.max(1, Math.min(99, Math.floor(START_CASH / h.quote.ltp))) : 99;
  const step = "h-11 w-11 grid place-items-center rounded-full bg-muted hover:bg-muted/70 disabled:opacity-40";
  return (
        <div className={cn("w-full max-w-sm", className)}>
          {h ? (
            <>
              <div className="flex items-center gap-2.5">
                <Avatar symbol={h.quote.symbol} size={30} />
                <div className="text-sm font-semibold">Buy {h.quote.symbol}</div>
              </div>
              <div className="mt-10 flex items-center justify-between">
                <button type="button" aria-label="One share fewer" className={step} disabled={qty <= 1} onClick={() => setQty((n) => Math.max(1, n - 1))}>
                  <Minus className="h-4 w-4" />
                </button>
                <RollingNumber value={String(qty)} className="num text-[48px] md:text-[64px] font-semibold tracking-tight" />
                <button type="button" aria-label="One share more" className={step} disabled={qty >= most} onClick={() => setQty((n) => Math.min(most, n + 1))}>
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <div className="text-center text-sm text-muted-foreground mt-3">shares at ₹{price(h.quote.ltp)}</div>
              <div className="mt-10 space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total</span>
                  <RollingNumber value={rupees(h.quote.ltp * qty)} className="num font-semibold" />
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Practice cash left</span>
                  <RollingNumber value={rupees(START_CASH - h.quote.ltp * qty)} className="num" />
                </div>
              </div>
              <LinkButton href={`/stocks/${encodeURIComponent(h.quote.symbol)}`} size="lg" className="mt-8 w-full">
                Buy {qty} {qty === 1 ? "share" : "shares"}
              </LinkButton>
            </>
          ) : (
            <Skeleton className="h-72 w-full !rounded-3xl" />
          )}
        </div>
  );
}

/* ─── Order book, the real component ──────────────────────────────────── */

function Book({ live }: { live: Live }) {
  const sym = live.hero?.quote.symbol;
  return (
    <section className="py-20 md:py-28 bg-muted/50">
      <Wrap className="grid grid-cols-1 md:grid-cols-[0.9fr_1.1fr] gap-12 md:gap-20 items-start">
        <div className="md:sticky md:top-24">
          <H2>See who&apos;s buying and who&apos;s selling</H2>
          <Lede>
            Every stock shows its best bids and asks, side by side, as a ladder or as a depth chart.
            {sym ? <> This is {sym}, live.</> : null}
          </Lede>
        </div>
        <div>{sym ? <Depth symbol={sym} /> : <Skeleton className="h-56 w-full !rounded-none" />}</div>
      </Wrap>
    </section>
  );
}

/* ─── Portfolio ───────────────────────────────────────────────────────── */

// Example holdings. Prices are live; the quantities and buy prices are made up.
const EXAMPLE_QTY = [6, 14, 25];
const EXAMPLE_GAIN = [0.06, -0.03, 0.11];

function Portfolio({ live }: { live: Live }) {
  return (
    <section className="py-20 md:py-28">
      <Wrap className="grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-20 items-center">
        <div className="md:order-2">
          <H2>Know where you stand</H2>
          <Lede>Your cash, your holdings and how each trade is doing, all on one screen.</Lede>
        </div>
        <PortfolioCard live={live} className="md:justify-self-start" />
      </Wrap>
    </section>
  );
}

function PortfolioCard({ live, className }: { live: Live; className?: string }) {
  const picks = (live.leaders ?? []).slice(1, 4);
  const holdings = picks.map((p, i) => ({ ...p, qty: EXAMPLE_QTY[i], cost: p.ltp * EXAMPLE_QTY[i] * (1 - EXAMPLE_GAIN[i]) }));
  const value = holdings.reduce((s, h) => s + h.ltp * h.qty, 0);
  const cost = holdings.reduce((s, h) => s + h.cost, 0);
  const cash = START_CASH - cost;
  return (
        <div className={cn("w-full max-w-sm", className)}>
            <div className="text-sm text-muted-foreground">Your portfolio</div>
            {picks.length ? (
              <>
                <div className="num text-[32px] md:text-[40px] font-semibold tracking-tight mt-1">{rupees(cash + value)}</div>
                <Change change={value - cost} changePct={cost ? ((value - cost) / cost) * 100 : 0} suffix="all time" className="text-sm block mt-2" />
                <div className="flex h-2 gap-0.5 mt-6">
                  {holdings.map((h, i) => (
                    <div key={h.symbol} style={{ flex: h.ltp * h.qty, background: ["#037a68", "#7048e8", "#e8590c"][i] }} />
                  ))}
                  <div className="bg-border" style={{ flex: cash }} />
                </div>
                <div className="mt-8 text-sm text-muted-foreground">Holdings</div>
                {holdings.map((h) => {
                  const pnl = h.ltp * h.qty - h.cost;
                  return (
                    <div key={h.symbol} className="flex items-center gap-2.5 py-2.5">
                      <Avatar symbol={h.symbol} size={30} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold truncate">{h.symbol}</div>
                        <div className="text-xs text-muted-foreground">{h.qty} shares</div>
                      </div>
                      <div className="text-right">
                        <div className="num text-sm font-semibold">{rupees(h.ltp * h.qty)}</div>
                        <div className={cn("num text-xs", pnl >= 0 ? "text-positive" : "text-negative")}>{signedRupees(pnl)}</div>
                      </div>
                    </div>
                  );
                })}
                <div className="flex items-center gap-2.5 py-2.5">
                  <span className="h-[30px] w-[30px] shrink-0 rounded-full bg-muted grid place-items-center text-xs font-semibold text-muted-foreground">₹</span>
                  <div className="flex-1 text-sm font-semibold">Cash</div>
                  <div className="num text-sm font-semibold">{rupees(cash)}</div>
                </div>
                <p className="mt-4 text-xs text-muted-foreground">Example holdings at today&apos;s prices</p>
              </>
            ) : (
              <Skeleton className="h-72 w-full mt-2 !rounded-3xl" />
            )}
        </div>
  );
}

/* ─── A year in pixel candles ─────────────────────────────────────────── */

function Year({ live }: { live: Live }) {
  const h = live.hero;
  const pts = h ? (h.candles["1Y"].length > 20 ? h.candles["1Y"] : h.candles["1M"]) : [];
  const first = pts[0]?.[1], last = pts[pts.length - 1]?.[1];
  return (
    <section className="pt-20 md:pt-28">
      <Wrap className="flex flex-wrap items-end justify-between gap-4">
        <H2 className="max-w-2xl">A year of {h ? h.name : "the biggest company on the NSE"}, in candles</H2>
        {first && last ? <Change change={last - first} changePct={((last - first) / first) * 100} suffix="this year" /> : null}
      </Wrap>
      <PixelCandles points={pts} n={26} className="mt-10 md:hidden" />
      <PixelCandles points={pts} className="mt-10 hidden md:block" />
    </section>
  );
}

/* ─── Four steps ──────────────────────────────────────────────────────── */

function Steps() {
  const steps = ["Sign up with Google or email.", "Look around. Everything's open to you.", "Buy something small.", "Come back tomorrow to see how it did."];
  return (
    <section className="py-20 md:py-28 bg-muted/50">
      <Wrap className="grid grid-cols-1 md:grid-cols-[0.8fr_1.2fr] gap-10">
        <H2>Your first trade in four steps</H2>
        <ol>
          {steps.map((s, i) => (
            <li key={s} className="flex items-baseline gap-6 py-4 first:pt-0">
              <span className="num text-brand text-2xl font-semibold w-8 shrink-0">{i + 1}</span>
              <span className="min-w-0 text-2xl md:text-3xl font-medium tracking-tight">{s}</span>
            </li>
          ))}
        </ol>
      </Wrap>
    </section>
  );
}

/* ─── Open source ─────────────────────────────────────────────────────── */

function OpenSource() {
  return (
    <section className="py-20 md:py-24">
      <Wrap className="flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="max-w-xl">
          <H2>Built in the open</H2>
          <Lede className="max-w-xl">Foursight is open source under the MIT licence. Read the code, report an issue or send a fix.</Lede>
        </div>
        <LinkButton href="https://github.com/h0i5/foursight" target="_blank" rel="noopener noreferrer" variant="outline" size="lg" className="self-start md:self-auto">
          <FaGithub className="h-5 w-5" /> View on GitHub
        </LinkButton>
      </Wrap>
    </section>
  );
}

/* ─── Closing scene ───────────────────────────────────────────────────── */

function Closing({ live }: { live: Live }) {
  return (
    <section>
      <Wrap className="pt-24 md:pt-32 text-center">
        <H2 className="md:text-6xl max-w-3xl mx-auto">Make your first trade</H2>
        <LinkButton href="/signup" size="lg" className="mt-10 px-8">
          Get started <ArrowRight className="h-4 w-4" />
        </LinkButton>
      </Wrap>
      <SceneFrame className="mt-16">
        <PixelHills points={live.hills} awake={live.open} dusk className="h-[200px] md:h-[320px]" />
      </SceneFrame>
    </section>
  );
}

/* ─── Bits shared with the phone screens ──────────────────────────────── */

/** The real chart, live, for the biggest company on the NSE. Press and slide along it. */
function HeroStock({ live }: { live: Live }) {
  const h = live.hero;
  const [range, setRange] = useState<Range>("1D");
  const [hover, setHover] = useState<Hover>(null);
  if (!h) {
    return (
      // Same layout as the loaded card, so nothing moves when the prices arrive.
      <div className="w-full max-w-md md:justify-self-end min-w-0">
        <span className="flex w-fit items-center gap-2.5">
          <span className="h-9 w-9 shrink-0 rounded-full bg-muted animate-pulse" />
          <span className="min-w-0">
            <SkeletonText className="text-sm font-semibold" bar="w-32" />
            <SkeletonText className="text-xs" bar="w-20" />
          </span>
        </span>
        {/* The real number, hidden under a bar: the same line box as the loaded price. */}
        <span className="relative block mt-4">
          <RollingNumber value="₹0,000.00" className="num block text-[32px] md:text-[40px] leading-none font-semibold tracking-tight invisible" />
          <Skeleton className="absolute left-0 top-1/2 -translate-y-1/2 h-8 md:h-10 w-48" />
        </span>
        <div className="text-sm leading-5 mt-2.5 min-h-5">
          <Skeleton className="inline-block align-middle h-3.5 w-32" />
        </div>
        <PriceChart className="mt-4" data={null} range="1D" onRange={() => {}} height={240} />
      </div>
    );
  }
  const { quote: q, candles, name } = h;
  const shown = hover?.v ?? q.ltp;
  const m = measured(hover, range, true);
  const from = range === "1D" ? q.prevClose : candles[range][0]?.[1];
  const delta = from ? shown - from : q.change;
  const deltaPct = from ? (delta / from) * 100 : q.changePct;
  const label = hover ? "" : range === "1D" ? (live.open ? "today" : "at close") : { "1W": "past week", "1M": "past month", "1Y": "past year" }[range];
  return (
    <div className="w-full max-w-md md:justify-self-end min-w-0">
      {/* flex, not inline-flex: an inline box's height follows its first item's baseline, which
          moves when the logo replaces the letter, and the price below would jump. */}
      <Link href={`/stocks/${encodeURIComponent(q.symbol)}`} className="hit flex w-fit items-center gap-2.5 group">
        <Avatar symbol={q.symbol} size={36} />
        <span className="min-w-0">
          <span className="block text-sm font-semibold truncate group-hover:text-brand">{name}</span>
          <span className="block text-xs text-muted-foreground">{q.symbol} · NSE</span>
        </span>
      </Link>
      <RollingNumber
        value={m ? m.big : `₹${price(shown)}`}
        className={cn("num block text-[32px] md:text-[40px] leading-none font-semibold tracking-tight mt-4", m && (m.up ? "text-positive" : "text-negative"))}
      />
      {m ? (
        <p className="text-sm leading-5 mt-2.5 block min-h-5 whitespace-nowrap overflow-hidden text-ellipsis text-muted-foreground num">{m.sub}</p>
      ) : (
        <Change change={delta} changePct={deltaPct} suffix={label} className="text-sm leading-5 mt-2.5 block min-h-5 whitespace-nowrap" />
      )}
      <PriceChart
        className="mt-4"
        data={candles}
        range={range}
        onRange={(r) => {
          setRange(r);
          setHover(null);
        }}
        prevClose={q.prevClose}
        height={240}
        onHover={setHover}
      />
    </div>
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
            {live.open ? "Live, updates every minute" : "The market's closed, so these are the last prices"}
          </span>
        </div>

        {/* Every index we follow, as the dashboard's small cards: phones scroll them sideways. */}
        <IndexCards className="mt-10" indices={live.indices} days={live.days} cols="md:grid-cols-3 lg:grid-cols-5" />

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
                className="grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_120px_140px_110px] gap-6 items-center py-4 hover:bg-muted/50 -mx-4 px-4 transition-colors"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Avatar symbol={m.symbol} />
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


/* ─── Proposal pieces (landing rethink) ─────────────────────────────────── */

/** Accounts on Foursight, rounded down. */
const PEOPLE = "2,100+";

function Proof({ className }: { className?: string }) {
  return (
    <p className={cn("text-sm text-muted-foreground", className)}>
      {PEOPLE} people have signed up · Free and open source
    </p>
  );
}

type TourTab = "buy" | "book" | "portfolio";
const TOUR: { value: TourTab; label: string; text: string }[] = [
  { value: "buy", label: "Buy", text: "Pick how many shares and tap Buy. It comes out of your practice cash." },
  { value: "book", label: "Order book", text: "See who's buying and who's selling, as a ladder or a depth chart." },
  { value: "portfolio", label: "Portfolio", text: "Your cash, your holdings and how each trade is doing." },
];

/** Buy, order book and portfolio as one section with a switch, in place of three. */
function Tour({ live }: { live: Live }) {
  const [tab, setTab] = useState<TourTab>("buy");
  const t = TOUR.find((x) => x.value === tab)!;
  const sym = live.hero?.quote.symbol;
  return (
    <section className="py-20 md:py-28 bg-muted/50">
      <Wrap className="grid grid-cols-1 md:grid-cols-[0.9fr_1.1fr] gap-10 md:gap-20 items-start">
        <div className="md:sticky md:top-24">
          <H2>Buy it, watch it, see how it did</H2>
          <Segmented
            className="mt-8"
            label="Show"
            fill="phone"
            options={TOUR.map(({ value, label }) => ({ value, label }))}
            value={tab}
            onChange={setTab}
          />
          <Lede className="mt-6">{t.text}</Lede>
        </div>
        <div className="w-full min-h-[440px] md:max-w-md md:justify-self-end">
          {tab === "buy" && <TicketCard live={live} className="max-w-none" />}
          {tab === "book" && (sym ? <Depth symbol={sym} /> : <Skeleton className="h-56 w-full !rounded-none" />)}
          {tab === "portfolio" && <PortfolioCard live={live} className="max-w-none" />}
        </div>
      </Wrap>
    </section>
  );
}

const ALSO: [string, React.ReactNode][] = [
  ["Orders after hours", "Place an order when the market's shut. It fills at 9:16 AM on the next trading day."],
  ["Booked and open profit", "See what your closed trades made, apart from what's still on paper."],
  ["Your trades as a spreadsheet", "Download your whole order history as a CSV file."],
  ["Live prices for your AI", "Connect an AI assistant to Foursight's MCP server and ask it about any NSE stock."],
  ["On your home screen", "Add Foursight to your phone and it opens like an app."],
  [
    "Open source",
    <>
      MIT licence.{" "}
      <a href="https://github.com/h0i5/foursight" target="_blank" rel="noopener noreferrer" className="text-brand font-semibold hover:underline underline-offset-4">
        Read the code on GitHub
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

/** Closing without the pixel scene, for a page that already leads with it. */
function ClosingPlain() {
  return (
    <section className="pt-8 pb-24 md:pb-32">
      <Wrap className="text-center">
        <H2 className="md:text-6xl max-w-3xl mx-auto">Make your first trade</H2>
        <LinkButton href="/signup" size="lg" className="mt-10 px-8">
          Start with ₹2.5 lakh <ArrowRight className="h-4 w-4" />
        </LinkButton>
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
    <section className="pt-10 md:pt-20 pb-16 md:pb-24">
      <Wrap className="grid grid-cols-1 md:grid-cols-[1fr_minmax(0,440px)] gap-12 md:gap-16 items-center">
        <div>
          <NiftyLine live={live} />
          <h1 className="mt-6 font-display text-[clamp(2.25rem,10.5vw,2.75rem)] leading-[1.04] sm:text-6xl lg:text-[72px] font-semibold tracking-tight">
            Try a trade. <span className="text-brand">Sign up when you like it.</span>
          </h1>
          <p className="mt-6 text-lg md:text-xl text-muted-foreground max-w-lg leading-relaxed">
            Live NSE prices and ₹2.5 lakh of practice money. Free, and you never add a rupee.
          </p>
          <Proof className="mt-6" />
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
  if (!cur) return <Skeleton className="h-[560px] w-full !rounded-[28px]" />;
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
              "h-10 shrink-0 rounded-full pl-1.5 pr-3.5 flex items-center gap-2 text-sm font-semibold transition-colors",
              p.symbol === cur.symbol ? "bg-brand/10 text-brand" : "bg-background text-muted-foreground hover:text-foreground"
            )}
          >
            <Avatar symbol={p.symbol} size={26} />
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
            You bought {qty} {cur.symbol} for {rupees(cur.ltp * qty)}.
          </p>
          <p className="mt-1.5 text-muted-foreground">Sign up and it goes into your account, with the rest of your ₹2.5 lakh.</p>
          <div className="mt-5 flex gap-3">
            <LinkButton href="/signup" size="lg" className="flex-1">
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
          <p className="mt-3 text-center text-xs text-muted-foreground">Practice money. No account needed to try.</p>
        </>
      )}
    </div>
  );
}
