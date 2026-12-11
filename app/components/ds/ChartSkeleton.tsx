import { cn } from "@/app/lib/utils";

// A gentle generic wave in a 0–400 by 0–100 box. Stretched to the chart's size.
const WAVE = "M0 64 C 30 60, 55 42, 90 47 S 150 72, 190 60 S 250 30, 290 36 S 350 58, 400 44";
// Candles follow the same wave: [x, top, bottom] of each body in the same box.
const CANDLES = Array.from({ length: 36 }, (_, i) => {
  const x = (i + 0.5) * (400 / 36);
  const y = 52 - 12 * Math.sin(i / 3.2) - 5 * Math.sin(i / 1.3);
  const h = 6 + ((i * 7) % 5) * 2.5;
  return [x, y - h / 2, y + h / 2] as const;
});

function Shape({ kind }: { kind: "line" | "candles" }) {
  return (
    <svg viewBox="0 0 400 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
      {kind === "line" ? (
        <path d={WAVE} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      ) : (
        CANDLES.map(([x, top, bottom]) => (
          <rect key={x} x={x - 3} y={top} width={6} height={bottom - top} rx={1} fill="currentColor" />
        ))
      )}
    </svg>
  );
}

/**
 * What a chart shows while it loads: the outline of a chart in a muted colour, with a slow
 * shimmer passing left to right. It sits where the real chart will be, so nothing moves when
 * the data arrives. With reduced motion the shimmer is off.
 */
export function ChartSkeleton({
  kind = "line",
  inset,
  className,
}: {
  kind?: "line" | "candles";
  /** The real chart's margins, so the outline lines up with where the line will draw. */
  inset?: { top: number; right: number; bottom: number; left: number };
  className?: string;
}) {
  return (
    <div role="status" aria-label="Loading chart" className={cn("absolute inset-0", className)}>
      <div className="absolute" style={{ top: inset?.top ?? 0, right: inset?.right ?? 0, bottom: inset?.bottom ?? 0, left: inset?.left ?? 0 }}>
        <div className="absolute inset-0 text-muted">
          <Shape kind={kind} />
        </div>
        <div className="chart-shimmer absolute inset-0 text-muted-foreground/30">
          <Shape kind={kind} />
        </div>
      </div>
    </div>
  );
}

/** A sparkline's loading state: the same muted wave at the sparkline's size. */
export function SparkSkeleton({ width = 96, height = 32 }: { width?: number; height?: number }) {
  return (
    <span aria-hidden className="relative inline-block align-middle" style={{ width, height }}>
      <span className="absolute inset-0 text-muted">
        <Shape kind="line" />
      </span>
      <span className="chart-shimmer absolute inset-0 text-muted-foreground/30">
        <Shape kind="line" />
      </span>
    </span>
  );
}
