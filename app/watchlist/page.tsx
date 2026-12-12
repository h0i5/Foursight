"use client";
import { RequireLogin } from "@/app/components/ds/RequireLogin";
import { useEffect, useState } from "react";
import { toast } from "@/app/components/ds/Toast";
import { X } from "lucide-react";
import { Page, PageTitle } from "@/app/components/ds/Section";
import { StockRow } from "@/app/components/ds/StockRow";
import { RowSkeleton } from "@/app/components/ds/Skeleton";
import { Empty } from "@/app/components/ds/Empty";
import { Change } from "@/app/components/ds/Change";
import { haptic } from "@/app/lib/haptics";
import { getWatchlist, removeFromWatchlist, type WatchItem } from "@/app/lib/api";
import { price } from "@/app/lib/format";
import { companyName } from "@/app/lib/names";
import { rememberFollow, saveWatchlist } from "@/app/lib/watch-cache";

function WatchlistPageInner() {
  const [items, setItems] = useState<WatchItem[] | null>(null);
  useEffect(() => {
    getWatchlist()
      .then((xs) => {
        setItems(xs);
        saveWatchlist(xs.map((x) => x.symbol));
      })
      .catch(() => setItems([]));
  }, []);

  async function remove(symbol: string) {
    const before = items;
    haptic("select");
    setItems((xs) => xs?.filter((x) => x.symbol !== symbol) ?? null);
    try {
      await removeFromWatchlist(symbol);
      rememberFollow(symbol, false);
      toast.success({ title: `Removed ${symbol}` });
    } catch {
      haptic("error");
      setItems(before);
      toast.error({ title: `Couldn't remove ${symbol}. Try again.` });
    }
  }

  return (
    <Page className="max-w-3xl">
      <PageTitle sub={items?.length ? `${items.length} ${items.length === 1 ? "stock" : "stocks"}` : undefined}>Watchlist</PageTitle>
      {!items ? (
        <RowSkeleton rows={6} />
      ) : items.length ? (
        <div className="divide-y divide-border">
          {items.map((w) => (
            <div key={w.symbol} className="flex items-center gap-2">
              <StockRow
                className="flex-1 min-w-0"
                symbol={w.symbol}
                name={companyName(w.symbol)}
                right={
                  <div className="text-right shrink-0">
                    <div className="num font-semibold">₹{price(w.ltp)}</div>
                    <Change change={w.change} changePct={w.changePct} className="text-sm" />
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
          ))}
        </div>
      ) : (
        <Empty title="Nothing here yet" body="Tap the star on any stock, or press W on its page, to follow it here." action="Explore stocks" href="/stocks" />
      )}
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
