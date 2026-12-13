"use client";
import { useId, type ReactNode } from "react";
import { cn } from "@/app/lib/utils";

/**
 * A person's picture when they have no photo: one of ten patterns in four teal tones,
 * drawn in a 64×64 box and clipped to a circle. The tones come from --avatar-* in
 * globals.css, so each pattern follows light and dark mode.
 */

const A = "rgb(var(--avatar-tint))";
const B = "rgb(var(--avatar-soft))";
const C = "rgb(var(--avatar-main))";
const D = "rgb(var(--avatar-deep))";

export const PATTERN_COUNT = 10;

const Bg = ({ fill = A }: { fill?: string }) => <rect width="64" height="64" fill={fill} />;

/** A tiled fill: `body` repeated every w×h, turned by `rot` degrees. */
function Tile({ id, w, h, rot = 0, children }: { id: string; w: number; h: number; rot?: number; children: ReactNode }) {
  return (
    <>
      <defs>
        <pattern id={id} width={w} height={h} patternUnits="userSpaceOnUse" patternTransform={`rotate(${rot})`}>
          {children}
        </pattern>
      </defs>
      <Bg />
      <rect width="64" height="64" fill={`url(#${id})`} />
    </>
  );
}

const ray = (i: number, r = 50) => `${32 + r * Math.cos((i * Math.PI) / 6)} ${32 + r * Math.sin((i * Math.PI) / 6)}`;

const PATTERNS: ((id: string) => ReactNode)[] = [
  // Stripes
  (id) => (
    <Tile id={id} w={8} h={8} rot={45}>
      <rect width="4" height="8" fill={C} />
    </Tile>
  ),
  // Dots
  (id) => (
    <Tile id={id} w={10} h={10}>
      <circle cx="5" cy="5" r="2.6" fill={C} />
    </Tile>
  ),
  // Rings
  () => (
    <>
      <Bg />
      {[28, 20, 12].map((r, i) => (
        <circle key={r} cx="22" cy="42" r={r} fill="none" stroke={[B, C, D][i]} strokeWidth="5" />
      ))}
    </>
  ),
  // Diamonds
  (id) => (
    <>
      <defs>
        <pattern id={id} width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="8" height="8" fill={C} />
          <rect x="8" y="8" width="8" height="8" fill={C} />
        </pattern>
      </defs>
      <Bg fill={B} />
      <rect width="64" height="64" fill={`url(#${id})`} />
    </>
  ),
  // Waves
  () => (
    <>
      <Bg />
      {[18, 30, 42].map((y, i) => (
        <path
          key={y}
          d={`M-4 ${y}c8-8 12-8 18 0s10 8 18 0 10-8 18 0 10 8 18 0`}
          fill="none"
          stroke={[B, C, D][i]}
          strokeWidth="5"
          strokeLinecap="round"
        />
      ))}
    </>
  ),
  // Scallops
  () => (
    <>
      <Bg />
      {[20, 34, 48].map((y, r) =>
        [0, 1, 2, 3, 4].map((k) => <path key={`${y}-${k}`} d={`M${k * 16 - (r % 2) * 8} ${y}a8 8 0 0 1 16 0z`} fill={[B, C, D][r]} />),
      )}
    </>
  ),
  // Lattice
  (id) => (
    <Tile id={id} w={14} h={14}>
      <path d="M0 0l14 14M14 0L0 14" stroke={C} strokeWidth="3" />
    </Tile>
  ),
  // Rays
  () => (
    <>
      <Bg />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d={`M32 32L${ray(i)}L${ray(i + 0.5)}z`} fill={i % 2 ? B : C} />
      ))}
      <circle cx="32" cy="32" r="6" fill={D} />
    </>
  ),
  // Bands
  () => (
    <>
      <Bg />
      <rect y="16" width="64" height="16" fill={B} />
      <rect y="32" width="64" height="16" fill={C} />
      <rect y="48" width="64" height="16" fill={D} />
    </>
  ),
  // Crosses
  (id) => (
    <Tile id={id} w={16} h={16}>
      <path d="M8 3v10M3 8h10" stroke={C} strokeWidth="3" strokeLinecap="round" />
    </Tile>
  ),
];

/** The pattern a person gets until they pick one: the same every visit for the same handle. */
export function patternFor(seed: string): number {
  let h = 2166136261;
  for (const ch of seed.toLowerCase()) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % PATTERN_COUNT;
}

/** Always exactly `size` pixels and round. Give `index` for a set pattern, or `seed` for the default one. */
export function PatternAvatar({
  seed,
  index,
  size = 36,
  className,
}: {
  seed?: string;
  index?: number;
  size?: number;
  className?: string;
}) {
  const id = "pa" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const i = index ?? patternFor(seed ?? "");
  return (
    <svg
      aria-hidden
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={cn("shrink-0 rounded-full", className)}
      style={{ clipPath: "circle(50%)" }}
    >
      {PATTERNS[((i % PATTERN_COUNT) + PATTERN_COUNT) % PATTERN_COUNT](id)}
    </svg>
  );
}
