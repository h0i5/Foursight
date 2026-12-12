import type { Point } from "@/app/lib/api";
import { SparkSkeleton } from "@/app/components/ds/ChartSkeleton";

/**
 * Tiny line chart for a row. Coloured by direction, no axes. No points yet means still loading.
 * `fluid` stretches it to its container's width (the line keeps its thickness).
 */
export function Spark({
  points,
  up,
  width = 96,
  height = 32,
  fluid,
}: {
  points?: Point[];
  up: boolean;
  width?: number;
  height?: number;
  fluid?: boolean;
}) {
  if (!points) return <SparkSkeleton width={width} height={height} />;
  if (points.length < 2) return <span style={{ width, height }} className="inline-block" />;
  const vs = points.map((p) => p[1]);
  const lo = Math.min(...vs), hi = Math.max(...vs) || 1;
  const d = vs
    .map((v, i) => `${i ? "L" : "M"}${((i / (vs.length - 1)) * width).toFixed(1)},${(height - 2 - ((v - lo) / (hi - lo || 1)) * (height - 4)).toFixed(1)}`)
    .join("");
  return (
    <svg
      width={fluid ? "100%" : width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio={fluid ? "none" : undefined}
      aria-hidden
      className={fluid ? "block overflow-visible chart-in" : "overflow-visible chart-in"}
    >
      <path
        d={d}
        fill="none"
        stroke={up ? "rgb(var(--positive))" : "rgb(var(--negative))"}
        strokeWidth={1.75}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect={fluid ? "non-scaling-stroke" : undefined}
      />
    </svg>
  );
}
