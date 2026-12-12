"use client";
import { Hold } from "@/app/components/ds/Hold";
import { AutoHeight } from "@/app/components/ds/AutoHeight";
import { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { getDepth, type Depth as DepthData, type DepthLevel } from "@/app/lib/api";
import { price } from "@/app/lib/format";
import { Segmented } from "@/app/components/ds/Segmented";
import { cn } from "@/app/lib/utils";
import { marketOpen } from "@/app/components/landing/market";

export type DepthView = "table" | "ladder" | "chart";

const qtyFmt = (n: number) => n.toLocaleString("en-IN");

/** The order book, in three styles to compare: side by side, a price ladder, or a depth chart. */
/** `hold`: an id for <Hold>, so the book keeps last visit's height while it loads. */
export function Depth({ symbol, view: initial = "table", switcher = true, hold }: { symbol: string; view?: DepthView; switcher?: boolean; hold?: string }) {
  const [d, setD] = useState<DepthData | null>(null);
  const [view, setView] = useState<DepthView>(initial);
  useEffect(() => {
    getDepth(symbol).then(setD).catch(() => setD({ buy: [], sell: [], time: null }));
  }, [symbol]);

  const empty = d && !d.buy.length && !d.sell.length;
  // A depth chart needs orders on both sides. After the close the book is often one-sided.
  const oneSided = d && !empty && (!d.buy.length || !d.sell.length);
  const [open, setOpen] = useState(true);
  useEffect(() => setOpen(marketOpen()), []);
  const max = d ? Math.max(1, ...d.buy.map((x) => x.qty), ...d.sell.map((x) => x.qty)) : 1;
  const totalBuy = d?.buy.reduce((s, x) => s + x.qty, 0) ?? 0;
  const totalSell = d?.sell.reduce((s, x) => s + x.qty, 0) ?? 0;

  return (
    <div>
      {switcher && (
        <Segmented
          className="mb-5"
          label="Order book style"
          value={view}
          onChange={setView}
          options={[
            { value: "table", label: "Side by side" },
            { value: "ladder", label: "Ladder" },
            { value: "chart", label: "Depth" },
          ]}
        />
      )}
      <AutoHeight>
      <Hold id={hold ?? "depth-other"} ready={!!d || !hold} fallback={<div className="h-56" />}>
      {!d ? (
        <div className="h-56" />
      ) : empty ? (
        <p className="text-sm text-muted-foreground py-6">
          {open ? "No orders right now." : "The market's closed, so the book is empty. It fills in from 9:15 AM."}
        </p>
      ) : (
        <>
          {!open && <p className="text-sm text-muted-foreground mb-4">Market's closed. These are the orders left at the close.</p>}
          {view === "table" && <SideBySide d={d} max={max} />}
          {view === "ladder" && <Ladder d={d} max={max} />}
          {view === "chart" &&
            (oneSided ? (
              <>
                {open && (
                  <p className="text-sm text-muted-foreground mb-4">
                    There are only {d.buy.length ? "buy" : "sell"} orders, so there's no depth to chart.
                  </p>
                )}
                <Ladder d={d} max={max} />
              </>
            ) : (
              <DepthChart d={d} />
            ))}
          <div className="mt-6">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-positive num">{qtyFmt(totalBuy)} bid</span>
              <span className="text-negative num">{qtyFmt(totalSell)} ask</span>
            </div>
            <div className="flex h-1.5 gap-0.5">
              {totalBuy > 0 && <div className="bg-positive" style={{ flex: totalBuy }} />}
              {totalSell > 0 && <div className="bg-negative" style={{ flex: totalSell }} />}
            </div>
          </div>
        </>
      )}
      </Hold>
      </AutoHeight>
    </div>
  );
}

function Bar({ qty, max, tone, from }: { qty: number; max: number; tone: "positive" | "negative"; from: "left" | "right" }) {
  return (
    <span
      className="absolute inset-y-px"
      style={{ [from]: 0, width: `${(qty / max) * 100}%`, background: `rgb(var(--${tone}) / 0.12)` }}
    />
  );
}

/** Bids on the left, asks on the right, a volume bar behind each row. */
function SideBySide({ d, max }: { d: DepthData; max: number }) {
  const rows = Math.max(d.buy.length, d.sell.length);
  return (
    <div>
      <div className="grid grid-cols-2 gap-2 sm:gap-6 text-xs sm:text-sm text-muted-foreground pb-2">
        <div className="flex justify-between px-2 sm:px-3"><span>Qty</span><span>Bid</span></div>
        <div className="flex justify-between px-2 sm:px-3"><span>Ask</span><span>Qty</span></div>
      </div>
      {Array.from({ length: rows }).map((_, i) => {
        const b = d.buy[i], s = d.sell[i];
        return (
          <div key={i} className="grid grid-cols-2 gap-2 sm:gap-6">
            <div className="relative flex justify-between items-center gap-2 h-10 px-2 sm:px-3 text-[13px] sm:text-sm">
              {b && <>
                <Bar qty={b.qty} max={max} tone="positive" from="right" />
                <span className="relative num text-muted-foreground">{qtyFmt(b.qty)}</span>
                <span className="relative num text-positive font-semibold">{price(b.price)}</span>
              </>}
            </div>
            <div className="relative flex justify-between items-center gap-2 h-10 px-2 sm:px-3 text-[13px] sm:text-sm">
              {s && <>
                <Bar qty={s.qty} max={max} tone="negative" from="left" />
                <span className="relative num text-negative font-semibold">{price(s.price)}</span>
                <span className="relative num text-muted-foreground">{qtyFmt(s.qty)}</span>
              </>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** One column of prices: asks above, the spread in the middle, bids below. */
function Ladder({ d, max }: { d: DepthData; max: number }) {
  const asks = [...d.sell].sort((a, b) => b.price - a.price);
  const bids = [...d.buy].sort((a, b) => b.price - a.price);
  const spread = d.sell.length && d.buy.length ? Math.min(...d.sell.map((x) => x.price)) - Math.max(...d.buy.map((x) => x.price)) : null;
  const row = (lv: DepthLevel, tone: "positive" | "negative") => (
    <div key={tone + lv.price} className="relative grid grid-cols-[1fr_auto_1fr] items-center h-9 text-[13px] sm:text-sm">
      <span className={cn("relative z-[1] num text-right pr-3 sm:pr-4", tone === "positive" ? "text-muted-foreground" : "")}>
        {tone === "positive" ? qtyFmt(lv.qty) : ""}
      </span>
      <span className={cn("relative z-[1] num font-semibold px-3 sm:px-4", tone === "positive" ? "text-positive" : "text-negative")}>
        {price(lv.price)}
      </span>
      <span className="relative z-[1] pl-3 sm:pl-4 num text-muted-foreground">{tone === "negative" ? qtyFmt(lv.qty) : ""}</span>
      <span
        className="absolute inset-y-px"
        style={{
          [tone === "positive" ? "right" : "left"]: "50%",
          width: `${(lv.qty / max) * 50}%`,
          background: `rgb(var(--${tone}) / 0.12)`,
        }}
      />
    </div>
  );
  return (
    <div className="max-w-md">
      <div className="grid grid-cols-[1fr_auto_1fr] text-xs sm:text-sm text-muted-foreground pb-2">
        <span className="text-right pr-3 sm:pr-4">Bid qty</span>
        <span className="px-3 sm:px-4">Price</span>
        <span className="pl-3 sm:pl-4">Ask qty</span>
      </div>
      {asks.map((a) => row(a, "negative"))}
      <div className="my-1.5 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        {spread != null && <span className="num">Spread ₹{price(spread)}</span>}
        <span className="h-px flex-1 bg-border" />
      </div>
      {bids.map((b) => row(b, "positive"))}
    </div>
  );
}

/**
 * Cumulative quantity around the mid price: bids build up to the left, asks to the right.
 * The axis is centred on the mid price so both sides get the same room, and the gap in
 * the middle is the spread.
 */
function DepthChart({ d }: { d: DepthData }) {
  const { data, lo, hi, mid, spread } = useMemo(() => {
    const bids = [...d.buy].sort((a, b) => b.price - a.price); // best first
    const asks = [...d.sell].sort((a, b) => a.price - b.price); // best first
    const bestBid = bids[0].price, bestAsk = asks[0].price;
    const mid = (bestBid + bestAsk) / 2;
    const reach = Math.max(mid - bids[bids.length - 1].price, asks[asks.length - 1].price - mid, bestAsk - bestBid) * 1.08;
    const lo = mid - reach, hi = mid + reach;

    // Bids: at a price x, the quantity wanting to buy at x or higher. Steps drop to the right.
    let c = 0;
    const b = bids.map((x) => ({ p: x.price, bid: (c += x.qty) })).reverse();
    // Asks: at a price x, the quantity offered at x or lower. Steps rise to the right.
    c = 0;
    const a = asks.map((x) => ({ p: x.price, ask: (c += x.qty) }));

    const data: { p: number; bid?: number; ask?: number }[] = [
      { p: lo, bid: b[0].bid },
      ...b,
      { p: mid, bid: 0, ask: 0 },
      ...a,
      { p: hi, ask: a[a.length - 1].ask },
    ];
    return { data, lo, hi, mid, spread: bestAsk - bestBid };
  }, [d]);

  return (
    <div>
      <div className="h-48 -mx-2">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
            <XAxis dataKey="p" type="number" domain={[lo, hi]} allowDataOverflow hide />
            <YAxis hide domain={[0, "dataMax"]} />
            <ReferenceLine x={mid} stroke="rgb(var(--muted-foreground))" strokeDasharray="3 4" strokeOpacity={0.5} />
            <Area type="stepBefore" dataKey="bid" stroke="rgb(var(--positive))" strokeWidth={2} fill="rgb(var(--positive))" fillOpacity={0.14} isAnimationActive={false} connectNulls={false} dot={false} activeDot={false} />
            <Area type="stepAfter" dataKey="ask" stroke="rgb(var(--negative))" strokeWidth={2} fill="rgb(var(--negative))" fillOpacity={0.14} isAnimationActive={false} connectNulls={false} dot={false} activeDot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="grid grid-cols-3 text-sm text-muted-foreground num mt-1">
        <span>₹{price(lo)}</span>
        <span className="text-center text-foreground">
          ₹{price(mid)} <span className="text-muted-foreground">· spread ₹{price(spread)}</span>
        </span>
        <span className="text-right">₹{price(hi)}</span>
      </div>
    </div>
  );
}
