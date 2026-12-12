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

// The candle library only loads once someone opens the candles view.
const CandleChart = dynamic(() => import("./CandleChart"), { ssr: false, loading: () => <ChartSkeleton kind="candles" /> });

const RANGES: { value: Range; label: string }[] = [
  { value: "1D", label: "1D" },
  { value: "1W", label: "1W" },
  { value: "1M", label: "1M" },
  { value: "1Y", label: "1Y" },
];

function stamp(t: number, range: Range) {
  const d = new Date(t);
  if (range === "1D") return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  if (range === "1Y") return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

type Hover = { t: number; v: number } | null;

// Plot margins, shared by the chart and the scrub overlay so they line up.
const M = { top: 12, right: 6, bottom: 4, left: 6 };

/**
 * Coinbase-style price chart: one line coloured by direction, a fade under it,
 * no price axis, faint time labels underneath, a dotted line at the previous
 * close and a live dot on 1D. Hover or slide a finger to scrub (the time rides
 * along with the point); drag with the mouse or use two fingers to measure the
 * move between two points.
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
  rupees,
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
  /** Prices are in rupees (stocks), not index points. */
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
      set(pts[Math.max(i, a ?? i)]);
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
                <linearGradient id={`fade-${id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity="var(--chart-fade)" />
                  <stop offset="100%" stopColor={color} stopOpacity={0} />
                </linearGradient>
                {/* While measuring: the span glows in the measured move's colour, a little brighter than the resting fill. */}
                <linearGradient id={`glow-${id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={mColor} style={{ stopOpacity: "calc(var(--chart-fade) * 1.6)" }} />
                  <stop offset="100%" stopColor={mColor} stopOpacity={0} />
                </linearGradient>
                {/* While scrubbing: the line is coloured from `from` to `to` and grey elsewhere, and the fill dims outside it. */}
                <linearGradient id={`line-${id}`} gradientUnits="userSpaceOnUse" x1={0} x2={Math.max(1, plotW)} y1="0" y2="0">
                  <stop offset={from / Math.max(1, plotW)} stopColor="rgb(var(--muted-foreground))" stopOpacity={measuring ? 0.45 : 1} />
                  <stop offset={from / Math.max(1, plotW)} stopColor={lineColor} />
                  <stop offset={to / Math.max(1, plotW)} stopColor={lineColor} />
                  <stop offset={to / Math.max(1, plotW)} stopColor="rgb(var(--muted-foreground))" stopOpacity={0.45} />
                </linearGradient>
                <mask id={`dim-${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
                  <rect x="0" y="0" width="100%" height="100%" fill="white" fillOpacity={measuring ? 0.12 : 0.3} />
                  <rect x={from} y="0" width={Math.max(0, to - from)} height="100%" fill="white" />
                </mask>
              </defs>
              <YAxis hide domain={[min, max]} />
              {range === "1D" && prevClose ? (
                <ReferenceLine y={prevClose} stroke="rgb(var(--muted-foreground))" strokeOpacity={0.55} strokeDasharray="2 5" />
              ) : null}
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
        {scrubbing && !showCandles && <style>{`.dim-${id} .recharts-area-area{mask:url(#dim-${id})}`}</style>}
        {pts.length > 1 && !showCandles && (
          <div
            className="absolute inset-0 touch-pan-y select-none cursor-crosshair"
            {...handlers}
          >
            {/* Measuring: a thin line in the move's colour at each end, and no dots; the glow shows the span. */}
            {measuring &&
              [lo, hi].map((k) => (
                <span
                  key={k}
                  aria-hidden
                  className="absolute w-px pointer-events-none opacity-50"
                  style={{ left: xCss(k), top: M.top, bottom: M.bottom, background: mColor }}
                />
              ))}
            {at &&
              !measuring &&
              [idx!].map((k) => (
                <span key={k}>
                  <span
                    aria-hidden
                    className="absolute w-px bg-muted-foreground/35 pointer-events-none"
                    style={{ left: xCss(k), top: M.top, bottom: M.bottom }}
                  />
                  <span
                    aria-hidden
                    className="absolute h-2.5 w-2.5 rounded-full ring-2 ring-background pointer-events-none"
                    style={{ left: xCss(k), top: yCss(pts[k].v), transform: "translate(-50%, -50%)", background: lineColor }}
                  />
                </span>
              ))}
          </div>
        )}
        {range === "1D" && pts.length > 1 && !hover && !showCandles && (
          <LiveDot pts={pts} min={min} max={max} color={color} />
        )}
        {/* The measured move between the two points, over the middle of the span. */}
        {measuring && !showCandles && (
          <div
            className="absolute top-0 -translate-x-1/2 text-center whitespace-nowrap pointer-events-none rounded-lg bg-background/85 px-1.5"
            style={{ left: `clamp(80px, ${xCss((lo + hi) / 2)}, calc(100% - 80px))` }}
          >
            <div className="num text-sm font-semibold" style={{ color: mColor }}>
              {delta >= 0 ? "+" : "−"}
              {rupees ? "₹" : ""}
              {price(Math.abs(delta))} ({delta >= 0 ? "+" : "−"}
              {Math.abs((delta / pts[lo].v) * 100).toFixed(2)}%)
            </div>
            <div className="num text-xs text-muted-foreground">
              {stamp(pts[lo].t, range)} – {stamp(pts[hi].t, range)}
            </div>
          </div>
        )}
        {/* The time of the scrub point, riding along with it. The candle view has no point position, so it stays centred. */}
        {hover && !measuring && (
          <div
            className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-xs text-muted-foreground num pointer-events-none"
            style={{ left: !showCandles && idx != null ? `clamp(52px, ${xCss(idx)}, calc(100% - 52px))` : "50%" }}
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
        <Segmented options={RANGES} value={range} onChange={onRange} label="Chart range" fill="phone" />
      </div>
    </div>
  );
}

/** Plain dot on the latest price. Placed with CSS percentages over the chart. */
function LiveDot({ pts, min, max, color }: { pts: { v: number }[]; min: number; max: number; color: string }) {
  const v = pts[pts.length - 1].v;
  const yPct = (1 - (v - min) / (max - min)) * 100;
  return (
    <span
      aria-hidden
      className="absolute right-[6px] pointer-events-none"
      style={{ top: `calc(12px + (100% - 16px) * ${yPct / 100})`, transform: "translate(50%, -50%)", color }}
    >
      <span className="block h-2 w-2 rounded-full" style={{ background: color }} />
    </span>
  );
}
