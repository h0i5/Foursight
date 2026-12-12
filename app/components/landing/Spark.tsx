import { useId } from "react";
import type { Point } from "@/app/lib/api";
import { SparkSkeleton } from "@/app/components/ds/ChartSkeleton";
import { cn } from "@/app/lib/utils";

/**
 * Tiny line chart for a row. Coloured by direction, with the same soft glow under the line as
 * the main charts, no axes. No points yet means still loading.
 * `fluid` stretches it to its container's width (the line keeps its thickness).
 * `floor` keeps that much room under the line's lowest point, so the glow still shows there.
 */
export function Spark({
  points,
  up,
  width = 96,
  height = 32,
  fluid,
  floor = 2,
  className,
}: {
  points?: Point[];
  up: boolean;
  width?: number;
  height?: number;
  fluid?: boolean;
  floor?: number;
  /** Extra classes on the svg, e.g. a CSS height that overrides `height` at some widths (with `fluid`). */
  className?: string;
}) {
  const id = useId();
  if (!points) return <SparkSkeleton width={width} height={height} />;
  if (points.length < 2) return <span style={{ width, height }} className="inline-block" />;
  const vs = points.map((p) => p[1]);
  const lo = Math.min(...vs), hi = Math.max(...vs) || 1;
  const d = vs
    .map((v, i) => `${i ? "L" : "M"}${((i / (vs.length - 1)) * width).toFixed(1)},${(height - floor - ((v - lo) / (hi - lo || 1)) * (height - floor - 2)).toFixed(1)}`)
    .join("");
  const color = up ? "rgb(var(--positive))" : "rgb(var(--negative))";
  return (
    <svg
      width={fluid ? "100%" : width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio={fluid ? "none" : undefined}
      aria-hidden
      className={cn(fluid ? "block overflow-visible chart-in" : "overflow-visible chart-in", className)}
    >
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="var(--chart-glow)" />
          <stop offset="85%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`${d}L${width},${height}L0,${height}Z`} fill={`url(#spark-${id})`} stroke="none" />
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={1.75}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect={fluid ? "non-scaling-stroke" : undefined}
      />
    </svg>
  );
}
