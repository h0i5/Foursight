"use client";
import { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { getDepth, type Depth as DepthData, type DepthLevel } from "@/app/lib/api";
import { price } from "@/app/lib/format";
import { Segmented } from "@/app/components/ds/Segmented";
import { cn } from "@/app/lib/utils";

export type DepthView = "table" | "ladder" | "chart";

const qtyFmt = (n: number) => n.toLocaleString("en-IN");

/** The order book, in three styles to compare: side by side, a price ladder, or a depth chart. */
export function Depth({ symbol, view: initial = "table", switcher = true }: { symbol: string; view?: DepthView; switcher?: boolean }) {
  const [d, setD] = useState<DepthData | null>(null);
  const [view, setView] = useState<DepthView>(initial);
  useEffect(() => {
    getDepth(symbol).then(setD).catch(() => setD({ buy: [], sell: [], time: null }));
  }, [symbol]);

  const empty = d && !d.buy.length && !d.sell.length;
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
      {!d ? (
        <div className="h-56" />
      ) : empty ? (
        <p className="text-sm text-muted-foreground py-6">No orders right now. The book fills in while the market is open.</p>
      ) : (
        <>
          {view === "table" && <SideBySide d={d} max={max} />}
          {view === "ladder" && <Ladder d={d} max={max} />}
          {view === "chart" && <DepthChart d={d} />}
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

/** Cumulative quantity at each price: bids rise to the left, asks to the right. */
function DepthChart({ d }: { d: DepthData }) {
  const data = useMemo(() => {
    const bids = [...d.buy].sort((a, b) => b.price - a.price);
    const asks = [...d.sell].sort((a, b) => a.price - b.price);
    let c = 0;
    const b = bids.map((x) => ({ p: x.price, bid: (c += x.qty) })).reverse();
    c = 0;
    const a = asks.map((x) => ({ p: x.price, ask: (c += x.qty) }));
    return [...b, ...a];
  }, [d]);
  const lo = data[0]?.p, hi = data[data.length - 1]?.p;
  return (
    <div>
      <div className="h-48 -mx-2">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
            <XAxis dataKey="p" type="number" domain={["dataMin", "dataMax"]} hide />
            <YAxis hide />
            <Area type="stepAfter" dataKey="bid" stroke="rgb(var(--positive))" strokeWidth={2} fill="rgb(var(--positive))" fillOpacity={0.14} isAnimationActive={false} connectNulls={false} />
            <Area type="stepBefore" dataKey="ask" stroke="rgb(var(--negative))" strokeWidth={2} fill="rgb(var(--negative))" fillOpacity={0.14} isAnimationActive={false} connectNulls={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="flex justify-between text-sm text-muted-foreground num mt-1">
        <span>₹{price(lo)}</span>
        <span>₹{price(hi)}</span>
      </div>
    </div>
  );
}
