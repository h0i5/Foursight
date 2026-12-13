"use client";
import { useId, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Area, AreaChart, ReferenceLine, ResponsiveContainer, YAxis } from "recharts";
import { ChartCandlestick, ChartSpline } from "lucide-react";
import type { Point, Range } from "@/app/lib/api";
import { cn } from "@/app/lib/utils";
import { Segmented } from "./Segmented";
import { ChartSkeleton } from "./ChartSkeleton";
import { toCandles } from "./candles";
import { timeTicks } from "./timeTicks";
import { haptic } from "@/app/lib/haptics";
import { price } from "@/app/lib/format";
import { track } from "@/app/lib/analytics";

// The candle library only loads once someone opens the candles view.
const CandleChart = dynamic(() => import("./CandleChart"), { ssr: false, loading: () => <ChartSkeleton kind="candles" /> });

const RANGES: { value: Range; label: string }[] = [
  { value: "1D", label: "1D" },
  { value: "1W", label: "1W" },
  { value: "1M", label: "1M" },
  { value: "1Y", label: "1Y" },
];

/** Short time for the pills on the chart: the time on 1D, the day otherwise. */
function short(t: number, range: Range) {
  const d = new Date(t);
  if (range === "1D") return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  if (range === "1Y") return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "2-digit" });
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function span(ms: number) {
  const m = Math.round(ms / 60000);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
  const d = Math.round(h / 24);
  if (d < 60) return `${d} day${d === 1 ? "" : "s"}`;
  const mo = Math.round(d / 30);
  return `${mo} months`;
}

/**
 * What a page shows in place of its price while someone measures on the chart:
 * the change, large, and a line with the percentage, the two times and the span.
 */
export function measured(h: Hover, range: Range, rupees?: boolean) {
  if (!h?.from) return null;
  const d = h.v - h.from.v;
  const up = d >= 0;
  const sign = up ? "+" : "−";
  return {
    up,
    big: `${sign}${rupees ? "₹" : ""}${price(Math.abs(d))}`,
    sub: `${sign}${Math.abs((d / h.from.v) * 100).toFixed(2)}% · ${stamp(h.from.t, range)} to ${stamp(h.t, range)} · ${span(h.t - h.from.t)}`,
  };
}

function stamp(t: number, range: Range) {
  const d = new Date(t);
  if (range === "1D") return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  if (range === "1Y") return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

/** The point under the cursor; while measuring, `from` is the start of the span. */
export type Hover = { t: number; v: number; from?: { t: number; v: number } } | null;

// Plot margins, shared by the chart and the scrub overlay so they line up.
// The top margin leaves room for the time pills over the plot.
const M = { top: 32, right: 6, bottom: 4, left: 6 };

/**
 * Price chart: one line coloured by direction with a glow under it that fades
 * out before the bottom, no price axis, faint time labels underneath, a dotted
 * line at the previous close and a dot with a halo on the latest price (1D).
 * Hover or slide a finger to scrub: a dotted line follows, the time rides along
 * in a pill and the line after the point turns grey. Drag with the mouse or use
 * two fingers to measure: the span stays lit, the rest turns grey, each end gets
 * a thin line capped with its time, and the page shows the change (see `measured`).
 */
export function PriceChart({
  data,
  range,
  onRange,
  prevClose,
  height = 320,
  onHover,
  allowCandles,
  bleed,
  className,
}: {
  data: Record<Range, Point[]> | null;
  range: Range;
  onRange: (r: Range) => void;
  prevClose?: number;
  height?: number;
  onHover?: (h: Hover) => void;
  /** Offer a Line/Candles switch above the chart. */
  allowCandles?: boolean;
  /** On phones, run the chart itself to the screen's edges (the controls keep the page margin). */
  bleed?: boolean;
  /** Prices are in rupees (stocks), not index points. Used by `measured`. */
  rupees?: boolean;
  className?: string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [hover, setHover] = useState<Hover>(null);
  const [view, setView] = useState<"line" | "candles">("line");
  const pts = useMemo(() => (data?.[range] ?? []).map(([t, v]) => ({ t, v })), [data, range]);
  const candles = useMemo(
    () => (allowCandles && view === "candles" ? toCandles(data?.[range] ?? []) : []),
    [allowCandles, view, data, range]
  );
  const showCandles = allowCandles && view === "candles";

  const base = range === "1D" && prevClose ? prevClose : pts[0]?.v;
  const last = pts[pts.length - 1]?.v;
  const up = last == null || base == null ? true : last >= base;
  const color = up ? "rgb(var(--positive))" : "rgb(var(--negative))";

  const [min, max] = useMemo(() => {
    const vs = pts.map((p) => p.v);
    if (range === "1D" && prevClose) vs.push(prevClose);
    if (!vs.length) return [0, 1];
    const lo = Math.min(...vs), hi = Math.max(...vs);
    const pad = (hi - lo || hi * 0.01) * 0.08;
    return [lo - pad, hi + pad];
  }, [pts, range, prevClose]);

  const set = (h: Hover) => {
    setHover(h);
    onHover?.(h);
  };

  // Scrubbing: a mouse hovers, a finger presses and slides. touch-action
  // pan-y leaves vertical swipes to the page, so scrolling past still works.
  // Measuring: drag with the mouse, or put two fingers on the chart, to see
  // the change between two points.
  const [idx, setIdx] = useState<number | null>(null);
  const [anchor, setAnchor] = useState<number | null>(null);
  // Plot width in pixels, for the gradients and masks that follow the scrub point.
  const [plotW, setPlotW] = useState(0);
  const mouseDown = useRef<number | null>(null);
  const fingers = useRef(new Map<number, number>());
  const frame = useRef(0);
  // Haptics while sliding: a light tick for each new point, and a firmer one on reaching
  // the high or the low, or crossing the open/previous-close line. They fire in the same
  // frame the price changes, so the feel and the rolling digits stay together.
  const extremes = useMemo(() => {
    let hi = 0, lo = 0;
    pts.forEach((p, i) => {
      if (p.v > pts[hi].v) hi = i;
      if (p.v < pts[lo].v) lo = i;
    });
    return { hi, lo };
  }, [pts]);
  const lastIdx = useRef<number | null>(null);
  const lastCandle = useRef<number | null>(null);
  const feel = (i: number) => {
    const j = lastIdx.current;
    lastIdx.current = i;
    if (j === i) return;
    if (j == null) return haptic("tick");
    // Reached or slid past the high or the low since the last tick.
    const hit = (k: number) => k !== j && k >= Math.min(i, j) && k <= Math.max(i, j);
    const crossed = base != null && pts[j] && pts[i] && Math.sign(pts[j].v - base) !== Math.sign(pts[i].v - base);
    haptic(hit(extremes.hi) || hit(extremes.lo) || crossed ? "detent" : "tick");
  };
  const indexAt = (clientX: number, r: DOMRect) => {
    const w = r.width - M.left - M.right;
    return Math.max(0, Math.min(pts.length - 1, Math.round(((clientX - r.left - M.left) / w) * (pts.length - 1))));
  };
  const apply = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    let i: number;
    let a: number | null = null;
    if (e.pointerType === "mouse") {
      i = indexAt(e.clientX, r);
      a = mouseDown.current;
    } else {
      const xs = [...fingers.current.values()];
      if (!xs.length) return;
      if (xs.length >= 2) {
        const p = indexAt(xs[0], r), q = indexAt(xs[1], r);
        a = Math.min(p, q);
        i = Math.max(p, q);
      } else i = indexAt(xs[0], r);
      // Inside the touch handler itself: iPhones only play the tick during a touch.
      feel(i);
    }
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      setPlotW(r.width);
      setIdx(i);
      setAnchor(a);
      const p = pts[Math.max(i, a ?? i)];
      set(a != null && a !== i ? { ...p, from: pts[Math.min(i, a)] } : p);
    });
  };
  const stop = () => {
    mouseDown.current = null;
    fingers.current.clear();
    lastIdx.current = null;
    cancelAnimationFrame(frame.current);
    setIdx(null);
    setAnchor(null);
    set(null);
  };
  const handlers = {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === "mouse") {
        if (e.button !== 0) return;
        mouseDown.current = indexAt(e.clientX, e.currentTarget.getBoundingClientRect());
      } else {
        e.currentTarget.setPointerCapture(e.pointerId);
        fingers.current.set(e.pointerId, e.clientX);
        if (fingers.current.size === 2) haptic("detent");
      }
      apply(e);
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType !== "mouse") {
        if (!fingers.current.has(e.pointerId)) return;
        fingers.current.set(e.pointerId, e.clientX);
      }
      apply(e);
    },
    onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === "mouse") {
        mouseDown.current = null;
        return apply(e);
      }
      fingers.current.delete(e.pointerId);
      if (fingers.current.size) apply(e);
      else stop();
    },
    onPointerCancel: (e: React.PointerEvent<HTMLDivElement>) => {
      fingers.current.delete(e.pointerId);
      if (!fingers.current.size) stop();
    },
    onPointerLeave: (e: React.PointerEvent<HTMLDivElement>) => e.pointerType === "mouse" && stop(),
  };

  const n1 = Math.max(1, pts.length - 1);
  const xPx = (i: number) => M.left + ((plotW - M.left - M.right) * i) / n1;
  const xCss = (i: number) => `calc(${M.left}px + (100% - ${M.left + M.right}px) * ${i / n1})`;
  const yCss = (v: number) => `calc(${M.top}px + (100% - ${M.top + M.bottom}px) * ${1 - (v - min) / (max - min)})`;
  const at = idx != null ? pts[idx] : null;
  const scrubbing = at != null;
  const measuring = anchor != null && idx != null && anchor !== idx;
  const lo = measuring ? Math.min(anchor!, idx!) : 0;
  const hi = measuring ? Math.max(anchor!, idx!) : 0;
  const delta = measuring ? pts[hi].v - pts[lo].v : 0;
  const mColor = delta >= 0 ? "rgb(var(--positive))" : "rgb(var(--negative))";
  // Line and fill: coloured up to the scrub point and grey after it; while measuring,
  // the span between the two points glows in the measured move's colour and the rest dims.
  const from = measuring ? xPx(lo) : 0;
  const to = measuring ? xPx(hi) : idx != null ? xPx(idx) : 0;
  const lineColor = measuring ? mColor : color;
  // Narrow span: the two end pills sit outside their lines so they don't overlap.
  const tight = measuring && to - from < 76;
  const ticks = useMemo(() => timeTicks(pts.map((p) => p.t), range), [pts, range]);

  return (
    <div className={cn("w-full", className)}>
      {allowCandles && (
        <div className="flex justify-end mb-2">
          <Segmented
            look="solid"
            size="icon"
            label="Chart type"
            value={view}
            onChange={(v) => {
              track("chart-type", { type: v });
              setView(v);
              stop();
            }}
            options={[
              { value: "line", aria: "Line chart", label: <ChartSpline className="h-4 w-4" strokeWidth={2} /> },
              { value: "candles", aria: "Candlestick chart", label: <ChartCandlestick className="h-4 w-4" strokeWidth={2} /> },
            ]}
          />
        </div>
      )}
      <div className={cn("relative", bleed && "-mx-4 sm:mx-0")} style={{ height }}>
        {data == null ? (
          <ChartSkeleton kind={showCandles ? "candles" : "line"} inset={M} />
        ) : pts.length < 2 ? (
          <div className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">
            No chart data for this range yet
          </div>
        ) : showCandles ? (
          <div className="chart-in absolute inset-0">
          <CandleChart
            candles={candles}
            height={height}
            onHover={(h) => {
              if (h && h.t !== lastCandle.current) haptic("tick");
              lastCandle.current = h?.t ?? null;
              set(h);
            }}
          />
          </div>
        ) : (
          <div className="chart-in absolute inset-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={pts} margin={M}>
              <defs>
                {/* The glow under the line: strongest at the line, gone before the bottom. */}
                <linearGradient id={`fade-${id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity="var(--chart-glow)" />
                  <stop offset="85%" stopColor={color} stopOpacity={0} />
                </linearGradient>
                {/* While measuring: the span glows in the measured move's colour. */}
                <linearGradient id={`glow-${id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={mColor} stopOpacity="var(--chart-glow)" />
                  <stop offset="85%" stopColor={mColor} stopOpacity={0} />
                </linearGradient>
                {/* Outside the span, or after the scrub point: a faint grey glow. */}
                <linearGradient id={`grey-${id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgb(var(--muted-foreground))" stopOpacity={0.1} />
                  <stop offset="85%" stopColor="rgb(var(--muted-foreground))" stopOpacity={0} />
                </linearGradient>
                {/* While scrubbing: the line is coloured from `from` to `to` and grey elsewhere, and the fill dims outside it. */}
                <linearGradient id={`line-${id}`} gradientUnits="userSpaceOnUse" x1={0} x2={Math.max(1, plotW)} y1="0" y2="0">
                  <stop offset={from / Math.max(1, plotW)} stopColor="rgb(var(--muted-foreground))" stopOpacity={measuring ? 0.45 : 1} />
                  <stop offset={from / Math.max(1, plotW)} stopColor={lineColor} />
                  <stop offset={to / Math.max(1, plotW)} stopColor={lineColor} />
                  <stop offset={to / Math.max(1, plotW)} stopColor="rgb(var(--muted-foreground))" stopOpacity={0.45} />
                </linearGradient>
                <mask id={`dim-${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
                  <rect x={from} y="0" width={Math.max(0, to - from)} height="100%" fill="white" />
                </mask>
                <mask id={`out-${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
                  <rect x="0" y="0" width="100%" height="100%" fill="white" />
                  <rect x={from} y="0" width={Math.max(0, to - from)} height="100%" fill="black" />
                </mask>
              </defs>
              <YAxis hide domain={[min, max]} />
              {range === "1D" && prevClose ? (
                <ReferenceLine y={prevClose} stroke="rgb(var(--muted-foreground))" strokeOpacity={0.55} strokeDasharray="2 4" />
              ) : null}
              {scrubbing && (
                <Area
                  type="monotone"
                  dataKey="v"
                  stroke="none"
                  fill={`url(#grey-${id})`}
                  className={`out-${id}`}
                  activeDot={false}
                  dot={false}
                  isAnimationActive={false}
                />
              )}
              <Area
                type="monotone"
                dataKey="v"
                stroke={scrubbing && plotW ? `url(#line-${id})` : color}
                strokeWidth={2}
                fill={measuring ? `url(#glow-${id})` : `url(#fade-${id})`}
                className={scrubbing ? `dim-${id}` : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
                activeDot={false}
                dot={false}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
          </div>
        )}
        {scrubbing && !showCandles && (
          <style>{`.dim-${id} .recharts-area-area{mask:url(#dim-${id})}.out-${id} .recharts-area-area{mask:url(#out-${id})}`}</style>
        )}
        {pts.length > 1 && !showCandles && (
          <div
            className="absolute inset-0 touch-pan-y select-none cursor-crosshair"
            {...handlers}
          >
            {/* Measuring: a thin line in the move's colour at each end, capped with its time. */}
            {measuring &&
              [lo, hi].map((k, n) => (
                <span key={k}>
                  <span
                    aria-hidden
                    className="absolute w-px pointer-events-none opacity-[0.55]"
                    style={{ left: xCss(k), top: M.top - 8, bottom: M.bottom, background: mColor }}
                  />
                  <span
                    className="absolute top-0 h-[22px] px-2.5 rounded-full whitespace-nowrap text-[11.5px] leading-[22px] font-medium num pointer-events-none"
                    style={{
                      left: `clamp(34px, ${xCss(k)}, calc(100% - 34px))`,
                      transform: tight ? (n ? "translateX(2px)" : "translateX(calc(-100% - 2px))") : "translateX(-50%)",
                      color: mColor,
                      background: `rgb(var(--${delta >= 0 ? "positive" : "negative"}) / 0.16)`,
                    }}
                  >
                    {short(pts[k].t, range)}
                  </span>
                </span>
              ))}
            {/* Scrubbing: a dotted line and a dot with a soft halo on the line. */}
            {at &&
              !measuring &&
              [idx!].map((k) => (
                <span key={k}>
                  <span
                    aria-hidden
                    className="absolute w-px pointer-events-none text-foreground opacity-50"
                    style={{
                      left: xCss(k),
                      top: M.top - 8,
                      bottom: M.bottom,
                      backgroundImage: "repeating-linear-gradient(to bottom, currentColor 0 2px, transparent 2px 6px)",
                    }}
                  />
                  <span
                    aria-hidden
                    className="absolute h-3.5 w-3.5 rounded-full pointer-events-none opacity-20"
                    style={{ left: xCss(k), top: yCss(pts[k].v), transform: "translate(-50%, -50%)", background: lineColor }}
                  />
                  <span
                    aria-hidden
                    className="absolute h-[7px] w-[7px] rounded-full ring-[1.5px] ring-background pointer-events-none"
                    style={{ left: xCss(k), top: yCss(pts[k].v), transform: "translate(-50%, -50%)", background: lineColor }}
                  />
                </span>
              ))}
          </div>
        )}
        {range === "1D" && pts.length > 1 && !hover && !showCandles && (
          <LiveDot pts={pts} min={min} max={max} color={color} />
        )}
        {/* The time of the scrub point, riding along with it. The candle view has no point position, so it stays centred. */}
        {hover && !measuring && (
          <div
            className="absolute top-0 -translate-x-1/2 h-[22px] px-2.5 rounded-full bg-muted whitespace-nowrap text-[11.5px] leading-[22px] text-foreground num pointer-events-none"
            style={{ left: !showCandles && idx != null ? `clamp(56px, ${xCss(idx)}, calc(100% - 56px))` : "50%" }}
          >
            {stamp(hover.t, range)}
          </div>
        )}
      </div>
      {/* Time labels for the line view; the candle view draws its own. */}
      {!showCandles && (
        <div aria-hidden className={cn("relative h-5 mt-1", bleed && "-mx-4 sm:mx-0")}>
          {data != null && pts.length > 1 &&
            ticks.map((k) => (
              <span
                key={k.i}
                className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-[11px] leading-5 text-muted-foreground/70 num"
                style={{ left: `calc(${M.left}px + (100% - ${M.left + M.right}px) * ${k.i / (pts.length - 1)})` }}
              >
                {k.label}
              </span>
            ))}
        </div>
      )}
      <div className="mt-3">
        <Segmented
          options={RANGES}
          value={range}
          onChange={(r) => {
            track("chart-range", { range: r });
            onRange(r);
          }}
          label="Chart range"
          fill="phone"
        />
      </div>
    </div>
  );
}

/** Dot on the latest price. Placed with CSS percentages over the chart. */
function LiveDot({ pts, min, max, color }: { pts: { v: number }[]; min: number; max: number; color: string }) {
  const v = pts[pts.length - 1].v;
  const yPct = (1 - (v - min) / (max - min)) * 100;
  return (
    <span
      aria-hidden
      className="absolute right-[6px] pointer-events-none"
      style={{ top: `calc(${M.top}px + (100% - ${M.top + M.bottom}px) * ${yPct / 100})`, transform: "translate(50%, -50%)" }}
    >
      {/* The latest price: a dot with a soft halo. */}
      <span className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-[0.18]" style={{ background: color }} />
      <span className="relative block h-[7px] w-[7px] rounded-full" style={{ background: color }} />
    </span>
  );
}
