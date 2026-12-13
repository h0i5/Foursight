"use client";
import { cn } from "@/app/lib/utils";
import { Reveal } from "@/app/components/ds/AutoHeight";
import { RequireLogin } from "@/app/components/ds/RequireLogin";
import { useEffect, useState } from "react";
import { toast } from "@/app/components/ds/Toast";
import { X } from "lucide-react";
import { Page, PageTitle } from "@/app/components/ds/Section";
import { StockRow } from "@/app/components/ds/StockRow";
import { RowSkeleton } from "@/app/components/ds/Skeleton";
import { Hold } from "@/app/components/ds/Hold";
import { Empty } from "@/app/components/ds/Empty";
import { Change } from "@/app/components/ds/Change";
import { haptic } from "@/app/lib/haptics";
import { getMovers, getWatchlist, removeFromWatchlist, type Mover, type WatchItem } from "@/app/lib/api";
import { pct, price } from "@/app/lib/format";
import { Section } from "@/app/components/ds/Section";
import { companyName } from "@/app/lib/names";
import { LoadError } from "@/app/components/ds/LoadError";
import { rememberFollow, saveWatchlist } from "@/app/lib/watch-cache";

function WatchlistPageInner() {
  const [items, setItems] = useState<WatchItem[] | null>(null);
  const [leaving, setLeaving] = useState<Set<string>>(() => new Set());
  const [movers, setMovers] = useState<Mover[] | null>(null);
  useEffect(() => {
    getMovers(8)
      .then((m) => setMovers([...m.gainers, ...m.losers]))
      .catch(() => setMovers([]));
  }, []);
  // A failed load says so, with a retry, instead of showing an empty list.
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    getWatchlist()
      .then((xs) => {
        setItems(xs);
        saveWatchlist(xs.map((x) => x.symbol));
      })
      .catch(() => setFailed(true));
  }, [attempt]);

  async function remove(symbol: string) {
    const before = items;
    haptic("select");
    // The row folds away first, then leaves the list.
    let failed = false;
    setLeaving((s) => new Set(s).add(symbol));
    setTimeout(() => {
      if (!failed) setItems((xs) => xs?.filter((x) => x.symbol !== symbol) ?? null);
      setLeaving((s) => {
        const n = new Set(s);
        n.delete(symbol);
        return n;
      });
    }, 260);
    try {
      await removeFromWatchlist(symbol);
      rememberFollow(symbol, false);
      toast.success({ title: `Removed ${symbol}` });
    } catch {
      haptic("error");
      failed = true;
      setLeaving((s) => {
        const n = new Set(s);
        n.delete(symbol);
        return n;
      });
      setItems(before);
      toast.error({ title: `Couldn't remove ${symbol}`, description: "Try again in a moment" });
    }
  }

  const up = items?.filter((w) => w.changePct > 0).length ?? 0;
  const down = items?.filter((w) => w.changePct < 0).length ?? 0;
  const sorted = items ? [...items].sort((a, b) => b.changePct - a.changePct) : [];
  const picks = sorted.length > 1 ? [{ label: "Best today", w: sorted[0] }, { label: "Worst today", w: sorted[sorted.length - 1] }] : [];
  const following = new Set(items?.map((w) => w.symbol));
  const others = (movers ?? []).filter((m) => !following.has(m.symbol)).sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct)).slice(0, 5);
  const count = items?.length ? `${items.length} ${items.length === 1 ? "stock" : "stocks"}` : undefined;
  const today = items?.length ? [up && `${up} up`, down && `${down} down`].filter(Boolean).join(", ") : "";

  return (
    <Page>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-x-16 gap-y-14">
        <div className="min-w-0">
          {/* While loading, the line under the title is held with a space so the list doesn't move. */}
          <PageTitle sub={items === null ? "\u00a0" : count && (today ? `${count} · ${today} today` : count)}>Watchlist</PageTitle>
          <Hold id="watch-list" ready={!!items || failed} fallback={<RowSkeleton rows={6} hold="watch-list" />}>
          {failed && !items ? (
            <LoadError
              what="your watchlist"
              onRetry={() => {
                setFailed(false);
                setAttempt((n) => n + 1);
              }}
            />
          ) : items?.length ? (
            <div>
              {items.map((w, i) => (
                <Reveal key={w.symbol} show={!leaving.has(w.symbol)} className={cn(i > 0 && "border-t border-border")}>
                {/* The highlight covers the whole row, the remove button included. */}
                <div className="flex items-center gap-2 row-bleed row-hover">
                  <StockRow
                    plain
                    className="flex-1 min-w-0"
                    symbol={w.symbol}
                    name={companyName(w.symbol)}
                    right={
                      <div className="text-right shrink-0">
                        <div className="num font-semibold">₹{price(w.ltp)}</div>
                        <Change change={w.change} changePct={w.changePct} className="block text-sm" />
                      </div>
                    }
                  />
                  <button
                    onClick={() => remove(w.symbol)}
                    aria-label={`Remove ${w.symbol}`}
                    className="hit h-9 w-9 shrink-0 grid place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                </Reveal>
              ))}
            </div>
          ) : (
            <Empty title="Nothing here yet" body="Tap the star on any stock, or press W on its page, to follow it here." action="Explore stocks" href="/stocks" />
          )}
          </Hold>
        </div>

        {/* Laptops have room beside the list: how it did today, and what else is moving. */}
        <aside className="hidden lg:block">
          <Hold id="watch-aside" ready={!!items && !!movers} fallback={<RowSkeleton rows={0} hold="watch-aside" />} className="sticky top-24">
          <div className="space-y-12">
            {picks.length > 0 && (
              <Section title="Your list today">
                {picks.map(({ label, w }) => (
                  <StockRow
                    key={label}
                    symbol={w.symbol}
                    sub={label}
                    right={
                      <div className="text-right shrink-0">
                        <div className="num font-semibold">{pct(w.changePct)}</div>
                        <div className="text-sm text-muted-foreground num">₹{price(w.ltp)}</div>
                      </div>
                    }
                  />
                ))}
              </Section>
            )}
            {others.length > 0 && (
              <Section title="Moving today" action="See all" href="/topmovers">
                {others.map((m) => (
                  <StockRow key={m.symbol} {...m} />
                ))}
              </Section>
            )}
          </div>
          </Hold>
        </aside>
      </div>
    </Page>
  );
}

export default function WatchlistPage() {
  return (
    <RequireLogin>
      <WatchlistPageInner />
    </RequireLogin>
  );
}
