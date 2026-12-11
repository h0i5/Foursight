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
import { marketOpen } from "@/app/components/landing/market";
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

function useLive() {
  const [leaders, setLeaders] = useState<MarketCapRow[] | null>(null);
  const [hero, setHero] = useState<{ quote: Quote; candles: Candles; name: string } | null>(null);
  const [indices, setIndices] = useState<IndexQuote[] | null>(null);
  const [movers, setMovers] = useState<Mover[] | null>(null);
  const [sparks, setSparks] = useState<Record<string, Point[]>>({});
  const [open, setOpen] = useState(true);

  useEffect(() => {
    let alive = true;
    async function load() {
      setOpen(marketOpen());
      getIndices().then((x) => alive && setIndices(x)).catch(() => alive && setIndices([]));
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
      // The five biggest moves today, up or down.
      const five = [...m.gainers, ...m.losers].sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct)).slice(0, 5);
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

  return { leaders, hero, indices, movers, sparks, open };
}

export default function Landing() {
  const live = useLive();
  return (
    <div className="overflow-x-clip">
      <Hero live={live} />
      <Market live={live} />
      <HowItWorks />
      <Screens live={live} />
      <WhyPractice />
      <OpenSource />
      <Faq />
      <FinalCta />
    </div>
  );
}

type Live = ReturnType<typeof useLive>;

function Wrap({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("max-w-6xl mx-auto px-5 sm:px-8", className)}>{children}</div>;
}

/* ─── 1. Hero ─────────────────────────────────────────────────────────── */

function Hero({ live }: { live: Live }) {
  return (
    <section className="pt-12 md:pt-20 pb-20 md:pb-28">
      <Wrap className="grid md:grid-cols-[1.1fr_0.9fr] gap-14 items-center">
        <div>
          <h1 className="font-display text-[44px] leading-[1.02] sm:text-6xl lg:text-[76px] font-semibold tracking-tight">
            Learn to trade before it costs you.
          </h1>
          <p className="mt-6 text-lg md:text-xl text-muted-foreground max-w-lg leading-relaxed">
            Buy and sell NSE stocks at market prices with ₹2.5 lakh of practice money. It&apos;s free, and you never add a rupee.
          </p>
          <div className="mt-9 flex flex-col sm:flex-row gap-3">
            <LinkButton href="/signup" size="lg" className="px-7">
              Start with ₹2.5 lakh
            </LinkButton>
            <LinkButton href="#market" size="lg" variant="secondary" className="px-7">
              See today&apos;s market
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

function HeroScreen({ live }: { live: Live }) {
  const h = live.hero;
  if (!h) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-10 rounded-full bg-muted animate-pulse" />
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-28" />
        <div className="h-48 rounded-[24px] bg-muted/60 animate-pulse mt-6" />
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
        <MiniArea points={candles["1D"].length > 1 ? candles["1D"] : candles["1M"]} base={q.prevClose} />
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

/* ─── 2. The market right now ─────────────────────────────────────────── */

function Market({ live }: { live: Live }) {
  const ix = (live.indices ?? []).filter((i) => i.name === "Nifty 50" || i.name === "Sensex");
  return (
    <section id="market" className="py-20 md:py-28 border-t border-border scroll-mt-16">
      <Wrap>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">The market right now</h2>
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className={cn("h-2 w-2 rounded-full", live.open ? "bg-positive live-pulse text-positive" : "bg-muted-foreground")} />
            {live.open ? "Live, updates every minute" : "Market closed, showing the last prices"}
          </span>
        </div>

        <div className="mt-10 flex flex-wrap gap-x-14 gap-y-6">
          {(ix.length ? ix : [null, null]).map((i, k) => (
            <div key={i?.name ?? k}>
              {i ? (
                <>
                  <div className="text-muted-foreground">{i.name}</div>
                  <div className="num text-3xl font-semibold mt-1">{price(i.value)}</div>
                  <Change change={i.change} changePct={i.changePct} className="mt-1 block" />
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
          <div className="hidden md:grid grid-cols-[minmax(0,1fr)_120px_140px_110px] gap-6 text-sm text-muted-foreground pb-3 border-b border-border">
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
                className="grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_120px_140px_110px] gap-6 items-center py-4 border-b border-border hover:bg-muted/50 -mx-4 px-4 rounded-full md:rounded-none transition-colors"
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
              <div key={i} className="flex items-center gap-3 py-4 border-b border-border">
                <div className="h-10 w-10 rounded-full bg-muted animate-pulse" />
                <Skeleton className="h-4 w-40" />
              </div>
            )
          )}
          {live.movers && live.movers.length === 0 && (
            <p className="py-8 text-muted-foreground">Prices aren&apos;t loading right now. Try again in a minute.</p>
          )}
        </div>
        <Link href="/stocks" className="mt-8 inline-flex items-center gap-2 font-semibold text-brand hover:underline underline-offset-4">
          See all 2,000+ stocks <ArrowRight className="h-4 w-4" />
        </Link>
      </Wrap>
    </section>
  );
}

/* ─── 3. How it works ─────────────────────────────────────────────────── */

function HowItWorks() {
  const steps = ["Sign up with Google or email.", "Get ₹2.5 lakh to practise with.", "Buy, sell and see how you'd have done."];
  return (
    <section className="py-20 md:py-28 border-t border-border">
      <Wrap className="grid md:grid-cols-[0.8fr_1.2fr] gap-10">
        <h2 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">How it works</h2>
        <ol>
          {steps.map((s, i) => (
            <li key={s} className="flex items-baseline gap-6 py-6 border-b border-border first:pt-0">
              <span className="num text-brand text-2xl font-semibold w-8">{i + 1}</span>
              <span className="text-2xl md:text-3xl font-medium tracking-tight">{s}</span>
            </li>
          ))}
        </ol>
      </Wrap>
    </section>
  );
}

/* ─── 4. Three screens from the app ───────────────────────────────────── */

// Example holdings for the portfolio screen. Prices are live; quantities are made up.
const EXAMPLE_QTY = [6, 14, 25];

function Screens({ live }: { live: Live }) {
  const picks = (live.leaders ?? []).slice(1, 4);
  const holdings = picks.map((p, i) => ({ ...p, qty: EXAMPLE_QTY[i], cost: p.ltp * EXAMPLE_QTY[i] * (1 - [0.06, -0.03, 0.11][i]) }));
  const value = holdings.reduce((s, h) => s + h.ltp * h.qty, 0);
  const cost = holdings.reduce((s, h) => s + h.cost, 0);
  const cash = 250000 - cost;

  const blocks = [
    {
      title: "Know where you stand.",
      body: "Your cash, what you hold and how each trade is doing, on one screen. The total always adds up.",
      screen: (
        <div>
          <div className="text-xs text-muted-foreground">Your portfolio</div>
          {picks.length ? (
            <>
              <div className="num text-[30px] font-semibold tracking-tight mt-1">{rupees(cash + value)}</div>
              <Change change={value - cost} changePct={cost ? ((value - cost) / cost) * 100 : 0} suffix="all time" className="text-xs block mt-1" />
              <div className="flex h-2 gap-1 mt-6">
                {holdings.map((h, i) => (
                  <div key={h.symbol} className="rounded-full" style={{ flex: h.ltp * h.qty, background: ["#037a68", "#7048e8", "#e8590c"][i] }} />
                ))}
                <div className="rounded-full bg-border" style={{ flex: cash }} />
              </div>
              <div className="mt-6 text-xs text-muted-foreground">Holdings</div>
              {holdings.map((h) => {
                const pnl = h.ltp * h.qty - h.cost;
                return (
                  <div key={h.symbol} className="flex items-center gap-2.5 py-2.5 border-b border-border">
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
            </>
          ) : (
            <Skeleton className="h-8 w-40 mt-2" />
          )}
        </div>
      ),
    },
    {
      title: "Charts without the clutter.",
      body: "One line, coloured by the day's direction. Drag across it to see the price at any moment, from today back to a year.",
      screen: live.hero ? (
        <div>
          <div className="text-xs text-muted-foreground">{live.hero.name}</div>
          <div className="num text-[30px] font-semibold tracking-tight mt-1">₹{price(live.hero.quote.ltp)}</div>
          <div className="mt-8 -mx-2">
            <MiniArea points={live.hero.candles["1Y"].length > 1 ? live.hero.candles["1Y"] : live.hero.candles["1M"]} height={260} />
          </div>
          <div className="flex gap-1 mt-3">
            {["1D", "1W", "1M", "1Y"].map((r) => (
              <span key={r} className={cn("px-3 h-7 grid place-items-center rounded-full text-xs font-semibold", r === "1Y" ? "bg-brand/10 text-brand" : "text-muted-foreground")}>
                {r}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <Skeleton className="h-8 w-40" />
      ),
    },
    {
      title: "Keep an eye on what you'd buy.",
      body: "Star a stock to follow it. Your watchlist sits on your home screen, so it's the first thing you see.",
      screen: (
        <div>
          <div className="font-display text-xl font-semibold">Watchlist</div>
          <div className="mt-3">
            {(live.leaders ?? []).slice(4, 10).map((w) => (
              <div key={w.symbol} className="flex items-center gap-2.5 py-2.5 border-b border-border">
                <Avatar symbol={w.symbol} logoUrl={w.logoUrl} size={30} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold truncate">{w.symbol}</div>
                </div>
                <div className="text-right">
                  <div className="num text-sm font-semibold">₹{price(w.ltp)}</div>
                  <div className={cn("num text-xs", w.change >= 0 ? "text-positive" : "text-negative")}>{pct(w.changePct)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ),
    },
  ];

  return (
    <section className="border-t border-border">
      {blocks.map((b, i) => (
        <div key={b.title} className="py-20 md:py-24">
          <Wrap className={cn("grid md:grid-cols-2 gap-12 md:gap-20 items-center")}>
            <div className={cn(i % 2 === 1 && "md:order-2")}>
              <h2 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">{b.title}</h2>
              <p className="mt-5 text-lg text-muted-foreground max-w-md leading-relaxed">{b.body}</p>
            </div>
            <div className={cn("flex justify-center", i % 2 === 1 ? "md:justify-start" : "md:justify-end")}>
              <Phone className="h-[540px]">{b.screen}</Phone>
            </div>
          </Wrap>
        </div>
      ))}
    </section>
  );
}

/* ─── 5. Why practice money ───────────────────────────────────────────── */

function WhyPractice() {
  return (
    <section className="py-24 md:py-32 border-t border-border">
      <Wrap className="max-w-4xl">
        <p className="font-display text-3xl md:text-[44px] leading-[1.15] font-semibold tracking-tight">
          Mistakes here are free.{" "}
          <span className="text-muted-foreground">
            The prices are real, the money isn&apos;t, so you can try the trade you&apos;ve been unsure about and see what happens.
          </span>
        </p>
      </Wrap>
    </section>
  );
}

/* ─── 6. Built in the open ────────────────────────────────────────────── */

function OpenSource() {
  return (
    <section className="py-20 md:py-24 border-t border-border">
      <Wrap className="flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="max-w-xl">
          <h2 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">Built in the open</h2>
          <p className="mt-5 text-lg text-muted-foreground leading-relaxed">
            Foursight is open source under the MIT licence. Read the code, file an issue or send a fix.
          </p>
        </div>
        <LinkButton href="https://github.com/h0i5/foursight" target="_blank" rel="noopener noreferrer" variant="outline" size="lg" className="self-start md:self-auto">
          <FaGithub className="h-5 w-5" /> View on GitHub
        </LinkButton>
      </Wrap>
    </section>
  );
}

/* ─── 7. Questions ────────────────────────────────────────────────────── */

const FAQ = [
  ["Is it free?", "Yes. There's nothing to pay for and no card to add."],
  ["Can I lose real money?", "No. You can't put money into Foursight or take any out. Every rupee in your account is practice money."],
  ["Where do the prices come from?", "They follow the NSE during market hours, 9:15 AM to 3:30 PM on weekdays. When the market's closed you'll see the last price."],
  ["Which stocks can I trade?", "Over 2,000 companies listed on the NSE, from the Nifty 50 down to small caps."],
];

function Faq() {
  return (
    <section className="py-20 md:py-28 border-t border-border">
      <Wrap className="grid md:grid-cols-[0.8fr_1.2fr] gap-10">
        <h2 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">Questions</h2>
        <div>
          {FAQ.map(([q, a]) => (
            <details key={q} className="group border-b border-border first:border-t">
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

/* ─── 8. Last call ────────────────────────────────────────────────────── */

function FinalCta() {
  return (
    <section className="py-24 md:py-32 border-t border-border text-center">
      <Wrap>
        <h2 className="font-display text-4xl md:text-6xl font-semibold tracking-tight max-w-3xl mx-auto">
          Try your first trade with practice money.
        </h2>
        <LinkButton href="/signup" size="lg" className="mt-10 px-8">
          Get started
        </LinkButton>
      </Wrap>
    </section>
  );
}
