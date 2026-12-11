"use client";
import { useId, useMemo, useState } from "react";
import { Area, AreaChart, ReferenceLine, ResponsiveContainer, Tooltip, YAxis } from "recharts";
import type { Point, Range } from "@/app/lib/api";
import { price } from "@/app/lib/format";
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
            <AreaChart
              data={pts}
              margin={{ top: 12, right: 6, bottom: 4, left: 6 }}
              onMouseMove={(s: any) => {
                const p = s?.activePayload?.[0]?.payload;
                if (p) set({ t: p.t, v: p.v });
              }}
              onMouseLeave={() => set(null)}
            >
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
              <Tooltip
                cursor={{ stroke: "rgb(var(--muted-foreground))", strokeOpacity: 0.35, strokeWidth: 1 }}
                content={() => null}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="v"
                stroke={color}
                strokeWidth={2}
                fill={`url(#fade-${id})`}
                className="chart-line"
                style={{ filter: `var(--chart-glow, none)` }}
                activeDot={{ r: 5, fill: color, stroke: "rgb(var(--background))", strokeWidth: 2 }}
                dot={false}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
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
      <div className="mt-4 flex items-center justify-between">
        <Segmented options={RANGES} value={range} onChange={onRange} label="Chart range" />
        {hover && <span className="num text-sm font-semibold">₹{price(hover.v)}</span>}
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
