"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { FaGithub } from "react-icons/fa";
import { LinkButton } from "@/app/components/ds/Button";
import { Avatar } from "@/app/components/ds/Avatar";
import { Change } from "@/app/components/ds/Change";
import { Skeleton } from "@/app/components/ds/Skeleton";
import { titleCase } from "@/app/components/ds/StockRow";
import { Phone } from "@/app/components/landing/Phone";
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
} from "@/app/lib/api";
import { pct, price, rupees, signedRupees } from "@/app/lib/format";
import { cn } from "@/app/lib/utils";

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
  const [open, setOpen] = useState(true);

  useEffect(() => {
    let alive = true;
    async function load() {
      setOpen(marketOpen());
      getIndices().then((x) => alive && setIndices(x)).catch(() => alive && setIndices([]));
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
          .catch(() => {})
      );
    }
    load();
    const t = setInterval(load, REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  return { leaders, hero, indices, movers, tape, hills, sparks, open };
}

export default function Landing() {
  const live = useLive();
  return (
    <div className="overflow-x-clip">
      <Hero live={live} />
      <Tape live={live} />
      <Scene live={live} />
      <Market live={live} />
      <Ticket live={live} />
      <Book live={live} />
      <Portfolio live={live} />
      <Year live={live} />
      <Steps />
      <OpenSource />
      <Faq />
      <Closing live={live} />
    </div>
  );
}

type Live = ReturnType<typeof useLive>;

function Wrap({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("max-w-6xl mx-auto px-5 sm:px-8", className)}>{children}</div>;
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
      <Wrap className="grid md:grid-cols-[1.1fr_0.9fr] gap-14 items-center">
        <div>
          <h1 className="font-display text-[clamp(2.25rem,10.5vw,2.75rem)] leading-[1.04] sm:text-6xl lg:text-[76px] font-semibold tracking-tight">
            trade the real market. <span className="text-brand">keep your real money.</span>
          </h1>
          <p className="mt-6 text-lg md:text-xl text-muted-foreground max-w-lg leading-relaxed">
            nse prices as they move, and ₹2.5 lakh of practice money to spend. it&apos;s free, and you never add a rupee.
          </p>
          <div className="mt-9 flex flex-col sm:flex-row gap-3">
            <LinkButton href="/signup" size="lg" className="px-7">
              start with ₹2.5 lakh
            </LinkButton>
            <LinkButton href="#market" size="lg" variant="secondary" className="px-7">
              see today&apos;s market
            </LinkButton>
          </div>
        </div>
        <div className="flex justify-center md:justify-end">
          <Phone>
            <HeroScreen live={live} />
          </Phone>
        </div>
      </Wrap>
    </section>
  );
}

/* ─── Scrolling strip of today's movers ───────────────────────────────── */

function Tape({ live }: { live: Live }) {
  if (!live.tape.length) return <div className="h-14" />;
  const row = (dup: boolean) =>
    live.tape.map((m) => (
      <Link
        key={(dup ? "b" : "a") + m.symbol}
        href={`/stocks/${encodeURIComponent(m.symbol)}`}
        tabIndex={dup ? -1 : undefined}
        aria-hidden={dup || undefined}
        className="flex items-center gap-2 px-6 h-14 shrink-0 hover:text-brand"
      >
        <span className="font-semibold">{m.symbol}</span>
        <span className="num text-muted-foreground">₹{price(m.ltp)}</span>
        <Change change={m.change} changePct={m.changePct} mode="pct" />
      </Link>
    ));
  return (
    <div className="overflow-hidden bg-muted/60" aria-label="today's movers">
      <div className="ticker flex w-max text-sm">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}

/* ─── Pixel landscape drawn from today's NIFTYBEES line ───────────────── */

function Scene({ live }: { live: Live }) {
  return (
    <section>
      <PixelHills points={live.hills} awake={live.open} className="h-[180px] sm:h-[240px] md:h-[300px]" />
      <Wrap className="py-4 flex items-center gap-2 text-sm text-muted-foreground">
        <span className={cn("h-2 w-2 rounded-full shrink-0", live.open ? "bg-positive live-pulse text-positive" : "bg-muted-foreground")} />
        {live.open
          ? "the market's open, so the little guy's up. the hills are today's NIFTYBEES chart, the etf that tracks the nifty 50."
          : "the market's shut till 9:15, so he's asleep. the hills are NIFTYBEES's last session, the etf that tracks the nifty 50."}
      </Wrap>
    </section>
  );
}

/* ─── Buy ticket ──────────────────────────────────────────────────────── */

function Ticket({ live }: { live: Live }) {
  const h = live.hero;
  const qty = 5;
  return (
    <section className="py-20 md:py-28">
      <Wrap className="grid md:grid-cols-2 gap-12 md:gap-20 items-center">
        <div>
          <H2>buying takes two taps.</H2>
          <Lede>pick how many shares, check the total, tap buy. it comes out of your practice cash, not your bank.</Lede>
        </div>
        <div className="flex justify-center md:justify-end">
          <Phone>
            {h ? (
              <div className="flex flex-col h-full">
                <div className="flex items-center gap-2.5">
                  <Avatar symbol={h.quote.symbol} size={30} />
                  <div className="text-sm font-semibold">buy {h.quote.symbol}</div>
                </div>
                <div className="flex gap-1 mt-5">
                  {["shares", "rupees"].map((t, i) => (
                    <span key={t} className={cn("px-3 h-8 grid place-items-center rounded-full text-xs font-semibold", i === 0 ? "bg-brand/10 text-brand" : "text-muted-foreground")}>
                      {t}
                    </span>
                  ))}
                </div>
                <div className="num text-[64px] font-semibold tracking-tight text-center mt-10 leading-none">{qty}</div>
                <div className="text-center text-sm text-muted-foreground mt-2">shares at ₹{price(h.quote.ltp)}</div>
                <div className="mt-10 space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">total</span>
                    <span className="num font-semibold">{rupees(h.quote.ltp * qty)}</span>
                  </div>
                  <div className="flex justify-between pt-3">
                    <span className="text-muted-foreground">practice cash</span>
                    <span className="num">{rupees(START_CASH)}</span>
                  </div>
                </div>
                <span className="mt-auto h-12 rounded-full bg-brand text-brand-foreground grid place-items-center font-semibold">buy {qty} shares</span>
              </div>
            ) : (
              <Skeleton className="h-8 w-40" />
            )}
          </Phone>
        </div>
      </Wrap>
    </section>
  );
}

/* ─── Order book, the real component ──────────────────────────────────── */

function Book({ live }: { live: Live }) {
  const sym = live.hero?.quote.symbol;
  return (
    <section className="py-20 md:py-28 bg-muted/50">
      <Wrap className="grid md:grid-cols-[0.9fr_1.1fr] gap-12 md:gap-20 items-start">
        <div className="md:sticky md:top-24">
          <H2>see who&apos;s buying and who&apos;s selling.</H2>
          <Lede>
            every stock shows its best bids and asks. read them side by side, as a ladder, or as a depth chart.
            {sym ? <> this one&apos;s {sym}, live.</> : null}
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
  const picks = (live.leaders ?? []).slice(1, 4);
  const holdings = picks.map((p, i) => ({ ...p, qty: EXAMPLE_QTY[i], cost: p.ltp * EXAMPLE_QTY[i] * (1 - EXAMPLE_GAIN[i]) }));
  const value = holdings.reduce((s, h) => s + h.ltp * h.qty, 0);
  const cost = holdings.reduce((s, h) => s + h.cost, 0);
  const cash = START_CASH - cost;
  return (
    <section className="py-20 md:py-28">
      <Wrap className="grid md:grid-cols-2 gap-12 md:gap-20 items-center">
        <div className="md:order-2">
          <H2>know where you stand.</H2>
          <Lede>your cash, what you hold and how each trade is doing, on one screen. the total always adds up.</Lede>
        </div>
        <div className="flex justify-center md:justify-start">
          <Phone>
            <div className="flex flex-col h-full">
            <div className="text-xs text-muted-foreground">your portfolio</div>
            {picks.length ? (
              <>
                <div className="num text-[30px] font-semibold tracking-tight mt-1">{rupees(cash + value)}</div>
                <Change change={value - cost} changePct={cost ? ((value - cost) / cost) * 100 : 0} suffix="all time" className="text-xs block mt-1" />
                <div className="flex h-2 gap-0.5 mt-6">
                  {holdings.map((h, i) => (
                    <div key={h.symbol} style={{ flex: h.ltp * h.qty, background: ["#037a68", "#7048e8", "#e8590c"][i] }} />
                  ))}
                  <div className="bg-border" style={{ flex: cash }} />
                </div>
                <div className="mt-6 text-xs text-muted-foreground">holdings</div>
                {holdings.map((h) => {
                  const pnl = h.ltp * h.qty - h.cost;
                  return (
                    <div key={h.symbol} className="flex items-center gap-2.5 py-2.5">
                      <Avatar symbol={h.symbol} logoUrl={h.logoUrl} size={30} />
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
                  <div className="flex-1 text-sm font-semibold">cash</div>
                  <div className="num text-sm font-semibold">{rupees(cash)}</div>
                </div>
                <p className="mt-auto text-[11px] text-muted-foreground">example holdings at today&apos;s prices</p>
              </>
            ) : (
              <Skeleton className="h-8 w-40 mt-2" />
            )}
            </div>
          </Phone>
        </div>
      </Wrap>
    </section>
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
        <H2 className="max-w-2xl">a year of {h ? h.name.toLowerCase() : "the biggest company on the nse"}, in candles.</H2>
        {first && last ? <Change change={last - first} changePct={((last - first) / first) * 100} suffix="this year" /> : null}
      </Wrap>
      <PixelCandles points={pts} n={26} className="mt-10 md:hidden" />
      <PixelCandles points={pts} className="mt-10 hidden md:block" />
    </section>
  );
}

/* ─── Four steps ──────────────────────────────────────────────────────── */

function Steps() {
  const steps = ["sign up with google or email.", "look around. nothing's locked.", "buy something small.", "come back tomorrow and see how it did."];
  return (
    <section className="py-20 md:py-28 bg-muted/50">
      <Wrap className="grid md:grid-cols-[0.8fr_1.2fr] gap-10">
        <H2>your first trade in four steps.</H2>
        <ol>
          {steps.map((s, i) => (
            <li key={s} className="flex items-baseline gap-6 py-4 first:pt-0">
              <span className="num text-brand text-2xl font-semibold w-8 shrink-0">{i + 1}</span>
              <span className="text-2xl md:text-3xl font-medium tracking-tight">{s}</span>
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
          <H2>built in the open.</H2>
          <Lede className="max-w-xl">foursight is open source under the mit licence. read the code, file an issue or send a fix.</Lede>
        </div>
        <LinkButton href="https://github.com/h0i5/foursight" target="_blank" rel="noopener noreferrer" variant="outline" size="lg" className="self-start md:self-auto">
          <FaGithub className="h-5 w-5" /> view on github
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
        <H2 className="md:text-6xl max-w-3xl mx-auto">go make your first trade.</H2>
        <LinkButton href="/signup" size="lg" className="mt-10 px-8">
          get started <ArrowRight className="h-4 w-4" />
        </LinkButton>
      </Wrap>
      <PixelHills points={live.hills} awake={live.open} dusk className="mt-16 h-[200px] md:h-[320px]" />
    </section>
  );
}

/* ─── Bits shared with the phone screens ──────────────────────────────── */

function HeroScreen({ live }: { live: Live }) {
  const h = live.hero;
  if (!h) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-10 rounded-full bg-muted animate-pulse" />
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-28" />
        <div className="h-52 bg-muted/60 animate-pulse mt-6" />
      </div>
    );
  }
  const { quote: q, candles, name } = h;
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2.5">
        <Avatar symbol={q.symbol} size={34} />
        <div className="min-w-0">
          <div className="text-sm font-semibold truncate">{name}</div>
          <div className="text-xs text-muted-foreground">{q.symbol} · NSE</div>
        </div>
      </div>
      <div className="num text-[34px] font-semibold tracking-tight mt-4 leading-none">₹{price(q.ltp)}</div>
      <Change change={q.change} changePct={q.changePct} suffix={live.open ? "today" : "at close"} className="text-sm mt-2 block" />
      <div className="mt-6 -mx-2">
        <MiniArea points={candles["1D"].length > 1 ? candles["1D"] : candles["1M"]} base={q.prevClose} height={200} />
      </div>
      <div className="flex gap-1 mt-3">
        {["1D", "1W", "1M", "1Y"].map((r, i) => (
          <span key={r} className={cn("px-3 h-7 grid place-items-center rounded-full text-xs font-semibold", i === 0 ? "bg-brand/10 text-brand" : "text-muted-foreground")}>
            {r}
          </span>
        ))}
      </div>
      <div className="mt-auto grid grid-cols-2 gap-2.5">
        <span className="h-11 rounded-full bg-negative text-white grid place-items-center text-sm font-semibold">Sell</span>
        <span className="h-11 rounded-full bg-brand text-brand-foreground grid place-items-center text-sm font-semibold">Buy</span>
      </div>
    </div>
  );
}

/** Small area chart drawn by hand, for the phone screens. */
function MiniArea({ points, base, height = 170 }: { points: Point[]; base?: number; height?: number }) {
  const W = 300;
  const vs = points.map((p) => p[1]);
  if (vs.length < 2) return <div style={{ height }} />;
  const all = base ? [...vs, base] : vs;
  const lo = Math.min(...all), hi = Math.max(...all);
  const y = (v: number) => 8 + (1 - (v - lo) / (hi - lo || 1)) * (height - 16);
  const line = vs.map((v, i) => `${i ? "L" : "M"}${((i / (vs.length - 1)) * W).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const up = vs[vs.length - 1] >= (base ?? vs[0]);
  const c = up ? "rgb(var(--positive))" : "rgb(var(--negative))";
  const id = up ? "lg-up" : "lg-dn";
  return (
    <svg viewBox={`0 0 ${W} ${height}`} width="100%" height={height} preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={c} stopOpacity="var(--chart-fade)" />
          <stop offset="1" stopColor={c} stopOpacity="0" />
        </linearGradient>
      </defs>
      {base ? <line x1="0" x2={W} y1={y(base)} y2={y(base)} stroke="rgb(var(--muted-foreground))" strokeOpacity=".5" strokeDasharray="2 5" vectorEffect="non-scaling-stroke" /> : null}
      <path d={`${line}L${W},${height}L0,${height}Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={c} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

/* ─── The market right now ───────────────────────────────────────────── */

function Market({ live }: { live: Live }) {
  const ix = (live.indices ?? []).filter((i) => i.name === "Nifty 50" || i.name === "Sensex");
  return (
    <section id="market" className="py-20 md:py-28 scroll-mt-16">
      <Wrap>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">the market right now.</h2>
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className={cn("h-2 w-2 rounded-full", live.open ? "bg-positive live-pulse text-positive" : "bg-muted-foreground")} />
            {live.open ? "live, updates every minute" : "market's closed, showing the last prices"}
          </span>
        </div>

        <div className="mt-10 flex flex-wrap gap-x-14 gap-y-6">
          {(ix.length ? ix : [null, null]).map((i, k) => (
            <div key={i?.name ?? k}>
              {i ? (
                <>
                  <div className="text-muted-foreground">{i.name}</div>
                  <div className="num text-3xl font-semibold mt-1">{price(i.value)}</div>
                  <Change change={i.change} changePct={i.changePct} unit="points" className="mt-1 block" />
                </>
              ) : (
                <div className="space-y-2.5">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-8 w-40" />
                  <Skeleton className="h-4 w-28" />
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="mt-12">
          <div className="hidden md:grid grid-cols-[minmax(0,1fr)_120px_140px_110px] gap-6 text-sm text-muted-foreground pb-3">
            <span>biggest moves today</span>
            <span />
            <span className="text-right">price</span>
            <span className="text-right">change</span>
          </div>
          {(live.movers ?? Array.from({ length: 5 }, () => null)).map((m, i) =>
            m ? (
              <Link
                key={m.symbol}
                href={`/stocks/${encodeURIComponent(m.symbol)}`}
                className="grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_120px_140px_110px] gap-6 items-center py-4 hover:bg-muted/50 -mx-4 px-4 transition-colors"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Avatar symbol={m.symbol} logoUrl={m.logoUrl} />
                  <span className="min-w-0">
                    <span className="block font-semibold truncate">{titleCase(m.name)}</span>
                    <span className="block text-sm text-muted-foreground">{m.symbol}</span>
                  </span>
                </span>
                <span className="hidden md:block">
                  <Spark points={live.sparks[m.symbol] ?? []} up={m.change >= 0} />
                </span>
                <span className="num font-semibold text-right">
                  ₹{price(m.ltp)}
                  <Change change={m.change} changePct={m.changePct} mode="pct" className="md:hidden block text-sm font-normal" />
                </span>
                <Change change={m.change} changePct={m.changePct} mode="pct" className="hidden md:block text-right" />
              </Link>
            ) : (
              <div key={i} className="flex items-center gap-3 py-4">
                <div className="h-10 w-10 rounded-full bg-muted animate-pulse" />
                <Skeleton className="h-4 w-40" />
              </div>
            )
          )}
          {live.movers && live.movers.length === 0 && (
            <p className="py-8 text-muted-foreground">prices aren&apos;t loading right now. try again in a minute.</p>
          )}
        </div>
        <Link href="/stocks" className="mt-8 inline-flex items-center gap-2 font-semibold text-brand hover:underline underline-offset-4">
          see all 2,000+ stocks <ArrowRight className="h-4 w-4" />
        </Link>
      </Wrap>
    </section>
  );
}

/* ─── Questions ───────────────────────────────────────────────────────── */

const FAQ = [
  ["is it free?", "yes. there's nothing to pay for and no card to add."],
  ["can i lose real money?", "no. you can't put money into foursight or take any out. every rupee in your account is practice money."],
  ["where do the prices come from?", "they follow the nse during market hours, 9:15 am to 3:30 pm on weekdays. when the market's closed you'll see the last price."],
  ["which stocks can i trade?", "over 2,000 companies listed on the nse, from the nifty 50 down to small caps."],
];

function Faq() {
  return (
    <section className="py-20 md:py-28">
      <Wrap className="grid md:grid-cols-[0.8fr_1.2fr] gap-10">
        <h2 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">questions.</h2>
        <div>
          {FAQ.map(([q, a]) => (
            <details key={q} className="group">
              <summary className="flex items-center justify-between gap-6 py-6 cursor-pointer list-none text-xl font-medium">
                {q}
                <span className="h-9 w-9 shrink-0 grid place-items-center rounded-full bg-muted group-open:rotate-45 transition-transform">
                  <Plus className="h-4 w-4" />
                </span>
              </summary>
              <p className="pb-6 -mt-2 text-muted-foreground text-lg leading-relaxed max-w-xl">{a}</p>
            </details>
          ))}
        </div>
      </Wrap>
    </section>
  );
}

