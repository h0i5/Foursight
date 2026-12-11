"use client";
import type { Point } from "@/app/lib/api";
import { cn } from "@/app/lib/utils";

/* Pixel art drawn from real prices. Every shape here sits on a square grid,
   and the SVG keeps cells square ("slice"), so it stays crisp at any width. */

/** Resample a price series to n columns and scale it to whole rows between lo and hi. */
function toColumns(values: number[], n: number, lo: number, hi: number): number[] {
  if (values.length < 2) return Array.from({ length: n }, (_, i) => Math.round(lo + (hi - lo) * (0.45 + 0.2 * Math.sin(i / 9))));
  const min = Math.min(...values), max = Math.max(...values);
  return Array.from({ length: n }, (_, i) => {
    const t = (i / (n - 1)) * (values.length - 1);
    const a = Math.floor(t), b = Math.min(values.length - 1, a + 1);
    const v = values[a] + (values[b] - values[a]) * (t - a);
    return Math.round(lo + ((v - min) / (max - min || 1)) * (hi - lo));
  });
}

/** Moving average, so the back hills roll more gently than the front ones. */
function smooth(values: number[], k: number) {
  return values.map((_, i) => {
    const s = values.slice(Math.max(0, i - k), i + k + 1);
    return s.reduce((a, b) => a + b, 0) / s.length;
  });
}

/** One rect per run of equal-height columns. */
function Ridge({ heights, rows, className, style }: { heights: number[]; rows: number; className?: string; style?: React.CSSProperties }) {
  const out: React.ReactNode[] = [];
  let start = 0;
  for (let i = 1; i <= heights.length; i++) {
    if (i === heights.length || heights[i] !== heights[start]) {
      const h = heights[start];
      out.push(<rect key={start} x={start} y={rows - h} width={i - start} height={h} />);
      start = i;
    }
  }
  return (
    <g className={className} style={style}>
      {out}
    </g>
  );
}

/* Deterministic "random" so stars don't jump between renders. */
const rand = (i: number) => {
  const x = Math.sin(i * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

/** Foursight's little four-eyed critter. 7 × 7 cells. */
const AWAKE = ["..XXX..", ".XXXXX.", "XWWXWWX", "XWPXWPX", "XXXXXXX", ".XXXXX.", ".X...X."];
const ASLEEP = ["..XXX..", ".XXXXX.", "XXXXXXX", "XWWXWWX", "XXXXXXX", ".XXXXX.", ".X...X."];

const Z = ["#####", "...#.", "..#..", ".#...", "#####"];
const z = (x: number, y: number) =>
  Z.flatMap((row, r) => [...row].map((c, k) => (c === "#" ? <rect key={`${r}-${k}`} x={x + k} y={y + r} width={1} height={1} /> : null)));

export function Critter({ x, y, awake, body = "rgb(var(--foreground))", lens = "rgb(var(--background))" }: { x: number; y: number; awake: boolean; body?: string; lens?: string }) {
  const map = awake ? AWAKE : ASLEEP;
  const cells: React.ReactNode[] = [];
  map.forEach((row, r) =>
    [...row].forEach((c, k) => {
      if (c === ".") return;
      const fill = c === "W" ? lens : body;
      cells.push(<rect key={`${r}-${k}`} x={k} y={r} width={1} height={1} fill={fill} />);
    })
  );
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={awake ? "px-bob" : undefined}>{cells}</g>
      {!awake && (
        <g fill={body}>
          {/* two little z's drifting up */}
          <g className="px-zzz">{z(8, -5)}</g>
          <g className="px-zzz px-zzz-2" fillOpacity={0.7}>{z(13, -11)}</g>
        </g>
      )}
    </g>
  );
}

/**
 * A landscape whose front hills are a real price line.
 * `awake` puts the sun out and the critter up; asleep gets a moon and stars.
 */
export function PixelHills({
  points,
  awake,
  dusk = false,
  className,
  cols = 160,
  rows = 40,
}: {
  points: Point[];
  awake: boolean;
  dusk?: boolean;
  className?: string;
  cols?: number;
  rows?: number;
}) {
  const vs = points.map((p) => p[1]);
  const front = toColumns(vs, cols, 6, rows * 0.55);
  const back = toColumns(smooth([...vs].reverse(), Math.max(2, Math.round(vs.length / 12))), cols, rows * 0.3, rows * 0.62);
  const far = toColumns(smooth(vs, Math.max(3, Math.round(vs.length / 6))), cols, rows * 0.42, rows * 0.7);
  // The critter stands on the highest front column near the middle. The SVG is
  // cropped at the sides on phones, so the edges may be off screen.
  const lo = Math.round(cols * 0.35), hi = Math.round(cols * 0.6);
  let peak = lo;
  for (let i = lo; i < hi; i++) if (front[i] > front[peak]) peak = i;
  const night = dusk || !awake;
  // Night is the same in light and dark mode: a deep teal sky with silhouettes.
  const P = night
    ? { far: "#24675e", back: "#1a524b", front: "#0d3531", edge: "rgb(255 255 255 / 0.1)", speck: "rgb(0 0 0 / 0.25)" }
    : { far: "rgb(var(--brand) / 0.1)", back: "rgb(var(--brand) / 0.22)", front: "rgb(var(--brand))", edge: "rgb(var(--background) / 0.28)", speck: "rgb(var(--foreground) / 0.16)" };
  const SKY = ["#071c1b", "#0a2725", "#0e3230", "#133e3a", "#194b45", "#205750", "#28645b", "#327166"];

  return (
    <svg
      viewBox={`0 0 ${cols} ${rows}`}
      preserveAspectRatio="xMidYMax slice"
      className={cn("block w-full", className)}
      shapeRendering="crispEdges"
      aria-hidden
    >
      {night && (
        <>
          {/* the sky in flat bands, darkest at the top */}
          {SKY.map((c, i) => (
            <rect key={c} x={0} y={(i * rows) / SKY.length} width={cols} height={rows / SKY.length + 0.5} fill={c} />
          ))}
          <g fill="#ffffff">
            {Array.from({ length: 34 }, (_, i) => (
              <rect
                key={i}
                x={Math.floor(rand(i + 1) * cols)}
                y={Math.floor(rand(i + 99) * rows * 0.5)}
                width={1}
                height={1}
                fillOpacity={0.3 + rand(i + 7) * 0.6}
                className={i % 4 === 0 ? "px-twinkle" : undefined}
                style={{ animationDelay: `${rand(i) * 3}s` }}
              />
            ))}
          </g>
          {/* crescent moon */}
          <g transform={`translate(${cols - 26} 4)`} fill="#f4ecd0">
            <rect x={2} y={0} width={3} height={1} />
            <rect x={1} y={1} width={2} height={1} />
            <rect x={0} y={2} width={2} height={3} />
            <rect x={1} y={5} width={2} height={1} />
            <rect x={2} y={6} width={3} height={1} />
          </g>
        </>
      )}
      {!night && (
        <g transform={`translate(${cols - 28} 3)`} style={{ fill: "rgb(var(--brand) / 0.35)" }}>
          <rect x={2} y={0} width={4} height={1} />
          <rect x={1} y={1} width={6} height={1} />
          <rect x={0} y={2} width={8} height={4} />
          <rect x={1} y={6} width={6} height={1} />
          <rect x={2} y={7} width={4} height={1} />
        </g>
      )}
      <Ridge heights={far} rows={rows} style={{ fill: P.far }} />
      <Ridge heights={back} rows={rows} style={{ fill: P.back }} />
      <Ridge heights={front} rows={rows} style={{ fill: P.front }} />
      {/* a lighter top edge and a few darker specks, for texture */}
      <g style={{ fill: P.edge }}>
        {front.map((h, i) => (
          <rect key={i} x={i} y={rows - h} width={1} height={1} />
        ))}
      </g>
      <g style={{ fill: P.speck }}>
        {front.map((h, i) =>
          h > 6 && rand(i + 3) > 0.72 ? <rect key={i} x={i} y={rows - h + 2 + Math.floor(rand(i + 5) * (h - 4))} width={1} height={1} /> : null
        )}
      </g>
      <Critter x={peak - 3} y={rows - front[peak] - 7} awake={awake} {...(night ? { body: "#f4ecd0", lens: "#0d3531" } : {})} />
    </svg>
  );
}

/** Pixel candlesticks: a price series bucketed into n candles. */
export function PixelCandles({ points, n = 52, className }: { points: Point[]; n?: number; className?: string }) {
  const vs = points.map((p) => p[1]);
  const size = Math.max(1, Math.ceil(vs.length / n));
  const candles: { o: number; h: number; l: number; c: number }[] = [];
  for (let i = 0; i < vs.length; i += size) {
    const s = vs.slice(i, i + size + 1); // overlap by one so candles join up
    if (s.length < 2) break;
    candles.push({ o: s[0], c: s[s.length - 1], h: Math.max(...s), l: Math.min(...s) });
  }
  const rows = 40, pad = 3, step = 4;
  const cols = Math.max(1, candles.length) * step;
  if (candles.length < 2) return <div className={cn("w-full aspect-[5/1]", className)} />;
  const lo = Math.min(...candles.map((k) => k.l)), hi = Math.max(...candles.map((k) => k.h));
  const y = (v: number) => Math.round(pad + (1 - (v - lo) / (hi - lo || 1)) * (rows - pad * 2));
  return (
    // Height follows width, so every candle shows on any screen instead of the edges being cropped.
    <svg viewBox={`0 0 ${cols} ${rows}`} style={{ aspectRatio: `${cols} / ${rows}` }} className={cn("block w-full h-auto", className)} shapeRendering="crispEdges" aria-hidden>
      {candles.map((k, i) => {
        const up = k.c >= k.o;
        const top = Math.min(y(k.o), y(k.c));
        const bottom = Math.max(y(k.o), y(k.c));
        const x = i * step;
        return (
          <g key={i} style={{ fill: up ? "rgb(var(--positive))" : "rgb(var(--negative))" }}>
            <rect x={x + 1} y={y(k.h)} width={1} height={Math.max(1, y(k.l) - y(k.h) + 1)} fillOpacity={0.6} />
            <rect x={x} y={top} width={3} height={Math.max(1, bottom - top + 1)} />
          </g>
        );
      })}
    </svg>
  );
}
