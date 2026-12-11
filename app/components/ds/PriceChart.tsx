"use client";
import { useId, useMemo, useRef, useState } from "react";
import { Area, AreaChart, ReferenceLine, ResponsiveContainer, YAxis } from "recharts";
import type { Point, Range } from "@/app/lib/api";
import { cn } from "@/app/lib/utils";
import { Segmented } from "./Segmented";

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
 * no axes, a dotted line at the previous close and a live dot on 1D.
 */
export function PriceChart({
  data,
  range,
  onRange,
  prevClose,
  height = 320,
  onHover,
  className,
}: {
  data: Record<Range, Point[]> | null;
  range: Range;
  onRange: (r: Range) => void;
  prevClose?: number;
  height?: number;
  onHover?: (h: Hover) => void;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const [hover, setHover] = useState<Hover>(null);
  const pts = useMemo(() => (data?.[range] ?? []).map(([t, v]) => ({ t, v })), [data, range]);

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
  const [idx, setIdx] = useState<number | null>(null);
  const pressed = useRef(false);
  const frame = useRef(0);
  const scrubAt = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const w = r.width - M.left - M.right;
      const i = Math.max(0, Math.min(pts.length - 1, Math.round(((x - r.left - M.left) / w) * (pts.length - 1))));
      setIdx(i);
      set(pts[i]);
    });
  };
  const stop = () => {
    pressed.current = false;
    cancelAnimationFrame(frame.current);
    setIdx(null);
    set(null);
  };
  const at = idx != null ? pts[idx] : null;
  const xPct = idx != null && pts.length > 1 ? idx / (pts.length - 1) : 0;
  const yPct = at ? 1 - (at.v - min) / (max - min) : 0;

  return (
    <div className={cn("w-full", className)}>
      <div className="relative" style={{ height }}>
        {data == null ? (
          <div className="absolute inset-0 grid place-items-center">
            <span className="h-5 w-5 rounded-full border-2 border-muted border-t-brand animate-spin" />
          </div>
        ) : pts.length < 2 ? (
          <div className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">
            No chart data for this range yet
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={pts} margin={M}>
              <defs>
                <linearGradient id={`fade-${id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity="var(--chart-fade)" />
                  <stop offset="100%" stopColor={color} stopOpacity={0} />
                </linearGradient>
                <filter id={`glow-${id}`} x="-5%" y="-20%" width="110%" height="140%">
                  <feGaussianBlur stdDeviation="3" result="b" />
                  <feMerge>
                    <feMergeNode in="b" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <YAxis hide domain={[min, max]} />
              {range === "1D" && prevClose ? (
                <ReferenceLine y={prevClose} stroke="rgb(var(--muted-foreground))" strokeOpacity={0.55} strokeDasharray="2 5" />
              ) : null}
              <Area
                type="monotone"
                dataKey="v"
                stroke={color}
                strokeWidth={2}
                fill={`url(#fade-${id})`}
                className="chart-line"
                style={{ filter: `var(--chart-glow, none)` }}
                activeDot={false}
                dot={false}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
        {pts.length > 1 && (
          <div
            className="absolute inset-0 touch-pan-y select-none"
            onPointerDown={(e) => {
              pressed.current = true;
              if (e.pointerType !== "mouse") e.currentTarget.setPointerCapture(e.pointerId);
              scrubAt(e);
            }}
            onPointerMove={(e) => (e.pointerType === "mouse" || pressed.current) && scrubAt(e)}
            onPointerUp={(e) => e.pointerType !== "mouse" && stop()}
            onPointerCancel={stop}
            onPointerLeave={(e) => e.pointerType === "mouse" && stop()}
          >
            {at && (
              <>
                <span
                  aria-hidden
                  className="absolute w-px bg-muted-foreground/35 pointer-events-none"
                  style={{ left: `calc(${M.left}px + (100% - ${M.left + M.right}px) * ${xPct})`, top: M.top, bottom: M.bottom }}
                />
                <span
                  aria-hidden
                  className="absolute h-2.5 w-2.5 rounded-full ring-2 ring-background pointer-events-none"
                  style={{
                    left: `calc(${M.left}px + (100% - ${M.left + M.right}px) * ${xPct})`,
                    top: `calc(${M.top}px + (100% - ${M.top + M.bottom}px) * ${yPct})`,
                    transform: "translate(-50%, -50%)",
                    background: color,
                  }}
                />
              </>
            )}
          </div>
        )}
        {range === "1D" && pts.length > 1 && !hover && (
          <LiveDot pts={pts} min={min} max={max} color={color} />
        )}
        {hover && (
          <div className="absolute top-0 left-1/2 -translate-x-1/2 text-xs text-muted-foreground num pointer-events-none">
            {stamp(hover.t, range)}
          </div>
        )}
      </div>
      <div className="mt-4">
        <Segmented options={RANGES} value={range} onChange={onRange} label="Chart range" />
      </div>
    </div>
  );
}

/** Pulsing dot on the latest price. Placed with CSS percentages over the chart. */
function LiveDot({ pts, min, max, color }: { pts: { v: number }[]; min: number; max: number; color: string }) {
  const v = pts[pts.length - 1].v;
  const yPct = (1 - (v - min) / (max - min)) * 100;
  return (
    <span
      aria-hidden
      className="absolute right-[6px] pointer-events-none"
      style={{ top: `calc(12px + (100% - 16px) * ${yPct / 100})`, transform: "translate(50%, -50%)", color }}
    >
      <span className="live-pulse block h-2.5 w-2.5 rounded-full" style={{ background: color }} />
    </span>
  );
}
