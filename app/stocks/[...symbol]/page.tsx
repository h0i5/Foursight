"use client";
import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "@/app/components/ds/Toast";
import { WatchStar } from "@/app/components/ds/WatchStar";
import { Avatar } from "@/app/components/ds/Avatar";
import { Change } from "@/app/components/ds/Change";
import { PriceChart, measured, type Hover } from "@/app/components/ds/PriceChart";
import { RollingNumber } from "@/app/components/ds/RollingNumber";
import { StatGrid } from "@/app/components/ds/StatGrid";
import { Section, wrap } from "@/app/components/ds/Section";
import { StockRow, titleCase } from "@/app/components/ds/StockRow";
import { Button, LinkButton } from "@/app/components/ds/Button";
import { Sheet } from "@/app/components/ds/Sheet";
import { Skeleton, SkeletonText } from "@/app/components/ds/Skeleton";
import { Hold } from "@/app/components/ds/Hold";
import { Tooltip } from "@/app/components/ds/Tooltip";
import { track } from "@/app/lib/analytics";
import {
  addToWatchlist,
  removeFromWatchlist,
  getWatchlist,
  getCandles,
  getMovers,
  getQuote,
  statusOf,
  getToken,
  type Candles,
  type Movers,
  type Quote,
  type Range,
} from "@/app/lib/api";
import { compact, price } from "@/app/lib/format";
import { cn } from "@/app/lib/utils";
import { useLoggedIn } from "@/app/hooks/useLoggedIn";
import { AuthSwitch, SignedIn } from "@/app/components/auth/AuthState";
import { haptic } from "@/app/lib/haptics";
import { useMarketStatus } from "@/app/hooks/useMarketStatus";
import { cachedWatchlist, rememberFollow, saveWatchlist } from "@/app/lib/watch-cache";
import { companyName, retiredSymbol } from "@/app/lib/names";
import { OrderTicket, type Side } from "./parts/OrderTicket";
import { Depth } from "./parts/Depth";
import { YourPosition } from "./parts/YourPosition";
import { WaitingNote } from "@/app/portfolio/WaitingOrders";
import { PastYear, PastYearSkeleton } from "./parts/PastYear";
import { AppBar } from "@/app/components/ds/AppBar";
import { PageTabs } from "@/app/components/ds/PageTabs";
import { FilingsList, useFilings } from "./parts/Filings";
import { ShareholdingView, useShareholding } from "./parts/Shareholding";
import { FinancialsView, useFinancials } from "./parts/Financials";
import { KeyStats, useCompany } from "./parts/KeyStats";
import { Peers, usePeers } from "./parts/Peers";
import { InsiderView, useInsider } from "./parts/Insider";

export const runtime = "edge";

export default function StockPage({ params }: { params: Promise<{ symbol: string | string[] }> }) {
  const p = use(params);
  const raw = Array.isArray(p.symbol) ? p.symbol[0] : p.symbol;
  const symbol = decodeURIComponent(raw ?? "").toUpperCase();
  const name = titleCase(companyName(symbol) || symbol);
  const gone = retiredSymbol(symbol);

  const [quote, setQuote] = useState<Quote | null>(null);
  const [failed, setFailed] = useState(false);
  const [candles, setCandles] = useState<Candles | null>(null);
  const [range, setRange] = useState<Range>("1D");
  const [hover, setHover] = useState<Hover>(null);
  const [movers, setMovers] = useState<Movers | null>(null);
  const [side, setSide] = useState<Side>("BUY");
  const [sheet, setSheet] = useState(false);
  const [loginPrompt, setLoginPrompt] = useState(false);
  const [following, setFollowing] = useState<boolean | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [tab, setTab] = useState<"overview" | "financials" | "filings" | "shareholding">("overview");
  const company = useCompany(symbol);
  const peers = usePeers(symbol);
  // Asked for only once their tab opens: NSE is read on demand and asks for restraint.
  const financials = useFinancials(symbol, tab === "financials");
  const filings = useFilings(symbol, tab === "filings");
  const holders = useShareholding(symbol, tab === "shareholding");
  const insider = useInsider(symbol, tab === "shareholding");
  // Ticks every minute, so "Live" turns to "Delayed" if the quotes stop coming.
  const [now, setNow] = useState(() => Date.now());
  const loggedIn = useLoggedIn();
  const market = useMarketStatus();

  const router = useRouter();

  useEffect(() => {
    if (!symbol) return;
    setFailed(false);
    getQuote(symbol)
      .then((q) => {
        // The stock has moved to a new symbol: show it there, so old links still work.
        if (q.symbol !== symbol) return router.replace(`/stocks/${encodeURIComponent(q.symbol)}`);
        setQuote(q);
      })
      .catch(() => setFailed(true));
    getCandles(symbol).then(setCandles).catch(() => setCandles({ "1D": [], "1W": [], "1M": [], "1Y": [] }));
    getMovers(6).then(setMovers).catch(() => {});
  }, [symbol, attempt, router]);

  // While the market's open, keep the price current. A failed fetch keeps the last price.
  useEffect(() => {
    if (!symbol || !market?.open) return;
    const t = setInterval(() => {
      setNow(Date.now());
      getQuote(symbol).then(setQuote).catch(() => {});
    }, 60_000);
    return () => clearInterval(t);
  }, [symbol, market?.open]);

  // Whether this stock is on the watchlist: from this browser's copy when there is one.
  useEffect(() => {
    if (!loggedIn || !symbol) return setFollowing(null);
    const cached = cachedWatchlist();
    if (cached) return setFollowing(cached.has(symbol));
    getWatchlist()
      .then((items) => {
        const set = new Set(items.map((w) => w.symbol));
        saveWatchlist(set);
        setFollowing(set.has(symbol));
      })
      .catch(() => setFollowing(null));
  }, [loggedIn, symbol]);

  const openTicket = useCallback((s: Side) => {
    if (!getToken()) {
      track("sign-in-prompt", { for: "trade" });
      return setLoginPrompt(true);
    }
    track("trade-open", { side: s.toLowerCase() });
    setSide(s);
    if (window.matchMedia("(min-width: 1024px)").matches) {
      document.getElementById("qty")?.focus();
    } else {
      setSheet(true);
    }
  }, []);

  const watch = useCallback(() => {
    if (!getToken()) {
      track("sign-in-prompt", { for: "watchlist" });
      return setLoginPrompt(true);
    }
    haptic("select");
    const on = !following;
    // The star changes at once; it goes back if the server says no.
    setFollowing(on);
    const done = () => {
      haptic("success");
      rememberFollow(symbol, on);
    };
    const req = on
      ? addToWatchlist(symbol).catch((err) => {
          // Already there: that's what was wanted.
          if (statusOf(err) !== 409) throw err;
        })
      : removeFromWatchlist(symbol).catch((err) => {
          if (statusOf(err) !== 404) throw err;
        });
    req.then(
      () => {
        done();
        track(on ? "watchlist-add" : "watchlist-remove");
        toast.success(on ? { title: "Added to watchlist", action: { label: "View", href: "/watchlist" } } : { title: "Removed from watchlist" });
      },
      () => {
        haptic("error");
        setFollowing(!on);
        toast.error({ title: "Watchlist didn't update", description: "Try again in a moment" });
      }
    );
  }, [symbol, following]);

  // B, S and W keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "b") openTicket("BUY");
      if (k === "s") openTicket("SELL");
      if (k === "w") watch();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openTicket, watch]);

  if (failed && gone) {
    return (
      <div className="px-4 py-24 text-center">
        <p className="font-display text-2xl font-semibold">
          {gone.now ? `${symbol} now trades as ${gone.now}` : `${symbol} is no longer listed`}
        </p>
        <LinkButton href={gone.now ? `/stocks/${encodeURIComponent(gone.now)}` : "/stocks"} variant="secondary" className="mt-6">
          {gone.now ? `Open ${gone.now}` : "Explore stocks"}
        </LinkButton>
      </div>
    );
  }

  // A stock we know of whose price didn't load: the data source is down, not the symbol.
  if (failed && companyName(symbol)) {
    return (
      <div className="px-4 py-24 text-center">
        <p className="font-display text-2xl font-semibold">{name}&apos;s price isn&apos;t loading</p>
        <Button variant="secondary" className="mt-6" onClick={() => setAttempt((n) => n + 1)}>
          Try again
        </Button>
      </div>
    );
  }

  if (failed) {
    return (
      <div className="px-4 py-24 text-center">
        <p className="font-display text-2xl font-semibold">We couldn&apos;t find {symbol}</p>
        <p className="text-muted-foreground mt-2">Check the symbol, or search for the company name.</p>
        <LinkButton href="/stocks" variant="secondary" className="mt-6">
          Explore stocks
        </LinkButton>
      </div>
    );
  }

  // While scrubbing the chart, the big number follows the finger.
  const shown = hover?.v ?? quote?.ltp ?? 0;
  // While measuring on the chart, the change between the two points takes the price's place.
  const m = measured(hover, range, true);
  const pts = candles?.[range] ?? [];
  const from = range === "1D" ? quote?.prevClose : pts[0]?.[1];
  const delta = from != null ? shown - from : quote?.change ?? 0;
  const deltaPct = from ? (delta / from) * 100 : quote?.changePct ?? 0;
  const closed = market != null && !market.open;
  // The feed's own time on the quote; over 15 minutes old while open reads as delayed.
  const delayed = !!market?.open && !!quote?.time && now - quote.time > 15 * 60_000;
  const label = hover ? "" : { "1D": closed ? "at close" : "today", "1W": "past week", "1M": "past month", "1Y": "past year" }[range];

  const dayPos = quote && quote.high > quote.low ? ((quote.ltp - quote.low) / (quote.high - quote.low)) * 100 : 50;

  return (
    <div className={cn(wrap, "md:pt-10 lg:pb-12")}>
      <AppBar shareTitle={`${name} (${symbol}) on Foursight`} following={following} onFollow={watch} />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-x-16 gap-y-12">
        <div className="min-w-0">
          {/* Phones: the company's logo beside its name, with ticker, exchange and market status under the name. */}
          <div className="md:hidden pt-3 flex items-center gap-3">
            <Avatar symbol={symbol} name={name} size={44} />
            <div className="min-w-0 flex-1">
              <h1 className="text-lg font-semibold leading-tight truncate">{name}</h1>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                <span>{symbol} · NSE</span>
                <Status market={market} delayed={delayed} />
              </p>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-3">
            <Avatar symbol={symbol} name={name} size={44} />
            <div className="min-w-0 flex-1">
              <h1 className="font-semibold text-lg leading-tight truncate">{name}</h1>
              <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                <span>{symbol} · NSE</span>
                <Status market={market} delayed={delayed} />
              </p>
            </div>
            <Tooltip content={<>Watchlist<kbd>W</kbd></>} describe={false}>
              <button
                onClick={watch}
                aria-label={following ? "Remove from watchlist" : "Add to watchlist"}
                aria-pressed={!!following}
                aria-keyshortcuts="W"
                className="hit -mr-2 h-11 w-11 shrink-0 grid place-items-center rounded-full hover:bg-muted"
              >
                <WatchStar on={following} />
              </button>
            </Tooltip>
          </div>

          <div className="mt-5 min-h-[88px]">
            {/* Held at last visit's height: the "opens at" line under the price shows only while
                the market's closed. */}
            <Hold
              id="stock-price"
              ready={!!quote}
              fallback={
                // The same line boxes as the price and change, so nothing moves when they load.
                <>
                  <span className="num big-num block">
                    <Skeleton className="inline-block align-middle h-[0.8em] w-56" />
                  </span>
                  <span className="mt-3 block text-base">
                    <Skeleton className="inline-block align-middle h-5 w-40" />
                  </span>
                </>
              }
            >
            {quote && (
              <>
                <RollingNumber
                  value={m ? m.big : `₹${price(shown)}`}
                  className={cn("num big-num block", m && (m.up ? "text-positive" : "text-negative"))}
                />
                {m ? (
                  <p className="mt-3 block text-base text-muted-foreground num">{m.sub}</p>
                ) : (
                  <Change change={delta} changePct={deltaPct} suffix={label} className="mt-3 block text-base" />
                )}
                {closed && (
                  // "Market closed" already shows beside the ticker, so only when it opens.
                  <p className="mt-1.5 text-sm text-muted-foreground">{opensLine(market?.label)}</p>
                )}
              </>
            )}
            </Hold>
          </div>

          <PriceChart
            className="mt-4"
            data={candles}
            range={range}
            onRange={(r) => {
              setRange(r);
              setHover(null);
            }}
            prevClose={quote?.prevClose}
            onHover={setHover}
            bleed
            rupees
          />

          {/* A gap, not space-y: the sign-in wrappers use display: contents, which takes no margin. */}
          <div className="mt-14 flex flex-col gap-14">
            <SignedIn>
              <WaitingNote symbol={symbol} className="rounded-2xl bg-muted px-4 py-3" />
              <YourPosition symbol={symbol} quote={quote} />
            </SignedIn>
            <div>
              <PageTabs
                label={`About ${symbol}`}
                options={[
                  { value: "overview", label: "Overview" },
                  { value: "financials", label: "Financials" },
                  { value: "filings", label: "Filings" },
                  { value: "shareholding", label: "Shareholding" },
                ]}
                value={tab}
                onChange={(t) => {
                  if (t === "financials" && tab !== "financials") track("financials-open");
                  if (t === "filings" && tab !== "filings") track("filings-open");
                  if (t === "shareholding" && tab !== "shareholding") track("shareholding-open");
                  setTab(t);
                }}
              />
              {/* Overview stays mounted while hidden, so the order book and its held height survive a switch. */}
              <div className={cn("mt-8 flex flex-col gap-14", tab !== "overview" && "hidden")}>
                <Section title="Today">
                  {quote ? (
                    <div className="mb-6">
                      <div className="flex justify-between text-sm text-muted-foreground mb-2">
                        <span>Low <span className="num text-foreground">₹{price(quote.low)}</span></span>
                        <span>High <span className="num text-foreground">₹{price(quote.high)}</span></span>
                      </div>
                      <div className="relative h-1.5 bg-muted">
                        <div className="absolute inset-y-0 left-0 bg-brand/40" style={{ width: `${dayPos}%` }} />
                        <span
                          className="absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 bg-brand"
                          style={{ left: `${dayPos}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    // The day's range while the quote loads: the same line and bar, so the grid below stays put.
                    <div aria-hidden className="mb-6">
                      <div className="flex justify-between text-sm mb-2">
                        <SkeletonText bar="w-24" />
                        <SkeletonText bar="w-24" />
                      </div>
                      <div className="h-1.5 bg-muted" />
                    </div>
                  )}
                  <StatGrid
                    items={[
                      { label: "Open", value: quote ? "₹" + price(quote.open) : "–" },
                      { label: "Previous close", value: quote ? "₹" + price(quote.prevClose) : "–" },
                      { label: "Volume", value: quote ? compact(quote.volume) : "–" },
                      { label: "Buyers to sellers", value: quote && quote.totalSellQty && quote.totalBuyQty ? (quote.totalBuyQty / quote.totalSellQty).toFixed(2) + "×" : "–" },
                      { label: "Upper circuit", value: quote?.upperCircuit ? "₹" + price(quote.upperCircuit) : "–" },
                      { label: "Lower circuit", value: quote?.lowerCircuit ? "₹" + price(quote.lowerCircuit) : "–" },
                    ]}
                    cols={3}
                  />
                </Section>

                <Hold id="past-year" ready={!!quote && !!candles} fallback={<PastYearSkeleton />} className="empty:hidden">
                  <PastYear year={candles?.["1Y"]} quote={quote} />
                </Hold>

                <Section title="Order book">
                  <Depth symbol={symbol} hold="depth" />
                </Section>

                <KeyStats data={company} quote={quote} />

                {/* Last, so however many peers it turns out to have, only the footer moves. */}
                <Peers state={peers} />
              </div>
              {tab === "financials" && (
                <div className="mt-6">
                  <FinancialsView state={financials} />
                </div>
              )}
              {tab === "filings" && (
                <div className="mt-4">
                  <FilingsList state={filings} symbol={symbol} />
                </div>
              )}
              {tab === "shareholding" && (
                <div className="mt-6 flex flex-col gap-14">
                  <ShareholdingView state={holders} symbol={symbol} />
                  <InsiderView state={insider} />
                </div>
              )}
            </div>
          </div>
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-12">
            <div>
              <h2 className="font-display text-xl font-semibold mb-4">Trade {symbol}</h2>
              <AuthSwitch
                signedIn={
                  <Hold id="ticket" ready={!!quote} fallback={<Skeleton className="h-64 w-full !rounded-none" />}>
                    {quote && <OrderTicket symbol={symbol} ltp={quote.ltp} side={side} onSide={setSide} />}
                  </Hold>
                }
                signedOut={<SignInNudge />}
              />
            </div>
            {movers && (
              <Section title="Moving today" action="See all" href="/stocks#movers">
                {[...movers.gainers.slice(0, 3), ...movers.losers.slice(0, 3)]
                  .filter((m) => m.symbol !== symbol)
                  .map((m) => (
                    <StockRow key={m.symbol} {...m} />
                  ))}
              </Section>
            )}
          </div>
        </aside>
      </div>

      {/* Phone: Buy and Sell pinned above the tab bar */}
      <div
        className={cn(
          "trade-bar lg:hidden fixed inset-x-0 z-30 px-4 pt-3 bg-background/90 backdrop-blur-xl border-t border-border flex gap-3",
          // On phones this page hides the tab bar (see .app-bar in globals.css), so the bar sits at the bottom.
          "bottom-0 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
        )}
      >
        <Button variant="danger" size="lg" className="flex-1" onClick={() => openTicket("SELL")}>
          Sell
        </Button>
        <Button size="lg" className="flex-1" onClick={() => openTicket("BUY")}>
          Buy
        </Button>
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)} title={`${side === "BUY" ? "Buy" : "Sell"} ${symbol}`}>
        {quote && <OrderTicket symbol={symbol} ltp={quote.ltp} side={side} onSide={setSide} onDone={() => setSheet(false)} />}
      </Sheet>

      <Sheet open={loginPrompt} onClose={() => setLoginPrompt(false)} title="Sign in to trade">
        <SignInNudge />
      </Sheet>
    </div>
  );
}

/** Beside the ticker: "Live" while the market's open, "Delayed" if the last quote is old, else "Market closed". */
function Status({ market, delayed }: { market: ReturnType<typeof useMarketStatus>; delayed: boolean }) {
  if (!market) return null;
  const live = market.open && !delayed;
  return (
    <span className={cn("inline-flex items-center gap-1.5", live && "text-brand")}>
      <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", live ? "bg-brand" : market.open ? "bg-amber-500" : "bg-muted-foreground")} />
      {live ? "Live" : market.open ? "Delayed" : "Market closed"}
    </span>
  );
}

/** "Market closed · opens Mon at 9:15 AM" → "Opens Mon at 9:15 AM", keeping a holiday's name. */
function opensLine(label?: string) {
  if (!label) return "";
  const m = label.match(/^Market closed(?: for (.+?))? · (.+)$/);
  if (!m) return label;
  const opens = m[2].charAt(0).toUpperCase() + m[2].slice(1);
  return m[1] ? `${m[1]} · ${opens}` : opens;
}

function SignInNudge() {
  return (
    <div>
      <p className="text-muted-foreground">
        Start with ₹2.5 lakh of practice money.
      </p>
      <div className="mt-5 flex gap-2">
        <LinkButton href="/signup" className="flex-1" onClick={() => track("cta-click", { place: "stock", target: "signup" })}>
          Get started
        </LinkButton>
        <LinkButton href="/login" variant="secondary" className="flex-1" onClick={() => track("cta-click", { place: "stock", target: "login" })}>
          Sign in
        </LinkButton>
      </div>
    </div>
  );
}
