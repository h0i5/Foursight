"use client";
// Preview only (branch readme-shots/shareholding-pie, never merged): ways to draw the
// shareholding split as a ring or pie, drawn from scratch in SVG, on Reliance's real
// figures for the quarter ended 30 Sep 2026.
import { useState } from "react";
import { cn } from "@/app/lib/utils";

export type Slice = { key: string; label: string; short: string; value: number; was: number | null; note?: string };

export const RELIANCE: Slice[] = [
  { key: "promoter", label: "Promoters", short: "Promoters", value: 50.44, was: 50.48 },
  { key: "fii", label: "Foreign institutions", short: "FIIs", value: 16.67, was: 17.2 },
  { key: "dii", label: "Domestic institutions", short: "DIIs", value: 21.72, was: 21.19, note: "Mutual funds 10.31%" },
  { key: "others", label: "Retail and others", short: "Retail and others", value: 11.17, was: 11.13 },
];
export const MF = 10.31;

/** The site's four shareholding tones: teal, lighter teal, lightest teal, grey. */
const FILL = ["rgb(var(--brand))", "rgb(var(--brand) / 0.6)", "rgb(var(--brand) / 0.3)", "rgb(var(--muted-foreground) / 0.25)"];
const DOT = ["bg-brand", "bg-brand/60", "bg-brand/30", "bg-muted-foreground/25"];
/** Text that sits on each tone. */
const ON = ["rgb(var(--brand-foreground))", "rgb(var(--foreground))", "rgb(var(--foreground))", "rgb(var(--foreground))"];

/* ─── Geometry ─────────────────────────────────────────────────────── */

const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
const pt = (cx: number, cy: number, r: number, deg: number) => [cx + r * Math.cos(rad(deg)), cy + r * Math.sin(rad(deg))] as const;
const f = (n: number) => Math.round(n * 100) / 100;

/** A ring segment from a0 to a1 degrees (0 at the top, clockwise), `gap` px cut from each end. */
function sector(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number, gap = 0) {
  const g1 = ((gap / 2) / r1) * (180 / Math.PI);
  const g0 = r0 > 0 ? ((gap / 2) / r0) * (180 / Math.PI) : 0;
  const large = a1 - a0 - 2 * g1 > 180 ? 1 : 0;
  const [x1, y1] = pt(cx, cy, r1, a0 + g1);
  const [x2, y2] = pt(cx, cy, r1, a1 - g1);
  if (r0 === 0) return `M${f(cx)} ${f(cy)}L${f(x1)} ${f(y1)}A${r1} ${r1} 0 ${large} 1 ${f(x2)} ${f(y2)}Z`;
  const [x3, y3] = pt(cx, cy, r0, a1 - g0);
  const [x4, y4] = pt(cx, cy, r0, a0 + g0);
  return `M${f(x1)} ${f(y1)}A${r1} ${r1} 0 ${large} 1 ${f(x2)} ${f(y2)}L${f(x3)} ${f(y3)}A${r0} ${r0} 0 ${large} 0 ${f(x4)} ${f(y4)}Z`;
}

/** An open arc along radius r, for round-capped strokes. */
function arc(cx: number, cy: number, r: number, a0: number, a1: number) {
  const [x1, y1] = pt(cx, cy, r, a0);
  const [x2, y2] = pt(cx, cy, r, a1);
  return `M${f(x1)} ${f(y1)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${f(x2)} ${f(y2)}`;
}

/** Start and end angle of each slice over `span` degrees from `from`. */
function angles(slices: Slice[], from = 0, span = 360) {
  const total = slices.reduce((t, s) => t + s.value, 0);
  let at = from;
  return slices.map((s) => {
    const a0 = at;
    at += (s.value / total) * span;
    return { ...s, a0, a1: at, mid: (a0 + at) / 2 };
  });
}

/* ─── Shared bits ──────────────────────────────────────────────────── */

function delta(now: number, was: number | null) {
  if (was === null) return "";
  const d = Math.round((now - was) * 100) / 100;
  return d === 0 ? "0.00" : `${d > 0 ? "+" : "−"}${Math.abs(d).toFixed(2)}`;
}

function Head() {
  return (
    <div className="flex items-baseline justify-between gap-3 pb-3 text-sm text-muted-foreground">
      <span>Quarter ended 30 Sep 2026</span>
      <span>Change since Jun</span>
    </div>
  );
}

function Rows({ slices, on, setOn, className }: { slices: Slice[]; on?: number | null; setOn?: (i: number | null) => void; className?: string }) {
  return (
    <ul className={className}>
      {slices.map((r, i) => (
        <li
          key={r.key}
          onPointerEnter={() => setOn?.(i)}
          onPointerLeave={() => setOn?.(null)}
          className={cn("flex items-baseline gap-3 py-3 transition-opacity", on != null && on !== i && "opacity-50")}
        >
          <span className={cn("h-2.5 w-2.5 shrink-0 self-center rounded-full", DOT[i])} />
          <div className="min-w-0 flex-1">
            <div className="truncate">{r.label}</div>
            {r.note && <div className="text-sm text-muted-foreground">{r.note}</div>}
          </div>
          <span className="num font-semibold">{r.value.toFixed(2)}%</span>
          <span className="num w-14 text-right text-sm text-muted-foreground">{delta(r.value, r.was)}</span>
        </li>
      ))}
    </ul>
  );
}

function Foot() {
  return <p className="mt-4 text-sm font-medium text-muted-foreground">Past quarters on NSE ↗</p>;
}

/* ─── A. Ring: thin round-capped ring, biggest holder in the middle, rows beside ───────── */

export function Ring({ slices = RELIANCE }: { slices?: Slice[] }) {
  const [on, setOn] = useState<number | null>(null);
  const S = 200, c = S / 2, r = 84, w = 14;
  const a = angles(slices);
  const pick = on ?? 0;
  // Round caps reach w/2 past each end: leave room for them plus a 6px gap.
  const capDeg = ((w / 2 + 3) / r) * (180 / Math.PI);
  return (
    <div>
      <Head />
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:gap-10">
        <div className="relative h-[200px] w-[200px] shrink-0">
          <svg viewBox={`0 0 ${S} ${S}`} className="h-full w-full" role="img" aria-label="Shareholding">
            {a.map((s, i) => (
              <path
                key={s.key}
                d={arc(c, c, r, s.a0 + capDeg, Math.max(s.a0 + capDeg + 0.01, s.a1 - capDeg))}
                fill="none"
                stroke={FILL[i]}
                strokeWidth={on === i ? w + 4 : w}
                strokeLinecap="round"
                className="transition-[stroke-width] duration-200"
                onPointerEnter={() => setOn(i)}
                onPointerLeave={() => setOn(null)}
              />
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-sm text-muted-foreground">{slices[pick].short}</span>
            <span className="num font-display text-3xl font-semibold tracking-tight">{slices[pick].value.toFixed(2)}%</span>
          </div>
        </div>
        <Rows slices={slices} on={on} setOn={setOn} className="w-full min-w-0 flex-1" />
      </div>
      <Foot />
    </div>
  );
}

/* ─── B. Callouts: ring with a line out to each label, no list ─────── */

function CalloutRing({ slices, W, R, T, small = false }: { slices: Slice[]; W: number; R: number; T: number; small?: boolean }) {
  const H = 2 * R + 84;
  const cx = W / 2, cy = H / 2;
  const a = angles(slices);
  const elbowR = R + (small ? 10 : 14);
  const reach = R + (small ? 18 : 30); // where each line ends, either side of the centre
  type L = { i: number; right: boolean; y: number; ax: number; ay: number; ex: number; ey: number };
  const lines: L[] = a.map((s, i) => {
    const [ax, ay] = pt(cx, cy, R + 4, s.mid);
    const [ex, ey] = pt(cx, cy, elbowR, s.mid);
    return { i, right: s.mid < 180, y: ey, ax, ay, ex, ey };
  });
  // Spread labels on each side so two lines of text never touch.
  const MIN = 42;
  for (const right of [true, false]) {
    const side = lines.filter((l) => l.right === right).sort((p, q) => p.y - q.y);
    for (let k = 1; k < side.length; k++) if (side[k].y - side[k - 1].y < MIN) side[k].y = side[k - 1].y + MIN;
    const over = (side.at(-1)?.y ?? 0) - (H - 20);
    if (over > 0) side.forEach((l) => (l.y -= over));
  }
  return (
    <div className="relative mx-auto" style={{ width: W, height: H }}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label="Shareholding">
        {a.map((s, i) => (
          <path key={s.key} d={sector(cx, cy, R - T, R, s.a0, s.a1, 3)} fill={FILL[i]} />
        ))}
        {lines.map((l) => {
          const x = l.right ? cx + reach : cx - reach;
          return (
            <polyline
              key={l.i}
              points={`${f(l.ax)},${f(l.ay)} ${f(l.ex)},${f(l.y)} ${f(x)},${f(l.y)}`}
              fill="none"
              stroke="rgb(var(--muted-foreground) / 0.45)"
              strokeWidth={1}
            />
          );
        })}
        {lines.map((l) => {
          const x = l.right ? cx + reach : cx - reach;
          return <circle key={l.i} cx={x} cy={l.y} r={2} fill="rgb(var(--muted-foreground) / 0.6)" />;
        })}
      </svg>
      {lines.map((l) => {
        const s = slices[l.i];
        const x = l.right ? cx + reach + 6 : W - (cx - reach - 6);
        return (
          <div
            key={l.i}
            className={cn("absolute -translate-y-1/2 whitespace-nowrap leading-tight", l.right ? "text-left" : "text-right")}
            style={l.right ? { left: x, top: l.y } : { right: x, top: l.y }}
          >
            <div className={cn("text-muted-foreground", small ? "text-xs" : "text-sm")}>{s.short}</div>
            <div>
              <span className="num font-semibold">{s.value.toFixed(2)}%</span>
              <span className="num ml-1.5 text-xs text-muted-foreground">{delta(s.value, s.was)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function Callouts({ slices = RELIANCE }: { slices?: Slice[] }) {
  return (
    <div>
      <Head />
      <div className="py-2 sm:hidden">
        <CalloutRing slices={slices} W={358} R={52} T={14} small />
      </div>
      <div className="hidden py-4 sm:block">
        <CalloutRing slices={slices} W={560} R={96} T={22} />
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{MF.toFixed(2)}% held by mutual funds, counted in DIIs.</p>
      <Foot />
    </div>
  );
}

/* ─── C. Half ring: a gauge-like arc, the promoters' share under it ── */

export function HalfRing({ slices = RELIANCE }: { slices?: Slice[] }) {
  const W = 320, R = 140, T = 26, cx = W / 2, cy = R + 6;
  const a = angles(slices, -90, 180);
  return (
    <div>
      <Head />
      <div className="mx-auto max-w-[420px]">
        <div className="relative mx-auto" style={{ maxWidth: W }}>
          <svg viewBox={`0 0 ${W} ${cy + 2}`} className="w-full" role="img" aria-label="Shareholding">
            {a.map((s, i) => (
              <path key={s.key} d={sector(cx, cy, R - T, R, s.a0, s.a1, 4)} fill={FILL[i]} />
            ))}
          </svg>
          <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
            <span className="text-sm text-muted-foreground">Promoters</span>
            <span className="num font-display text-4xl font-semibold tracking-tight">{slices[0].value.toFixed(2)}%</span>
          </div>
        </div>
      </div>
      <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5">
        {slices.map((s, i) => (
          <div key={s.key} className="min-w-0">
            <dt className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", DOT[i])} />
              <span className="truncate">{s.label}</span>
            </dt>
            <dd className="mt-1 pl-[18px]">
              <span className="num text-lg font-semibold">{s.value.toFixed(2)}%</span>
              <span className="num ml-2 text-sm text-muted-foreground">{delta(s.value, s.was)}</span>
            </dd>
          </div>
        ))}
      </dl>
      <Foot />
    </div>
  );
}

/* ─── D. Pie: solid slices with the share printed on each ─────────── */

export function Pie({ slices = RELIANCE }: { slices?: Slice[] }) {
  const S = 240, c = S / 2, R = 116;
  const a = angles(slices);
  return (
    <div>
      <Head />
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:gap-10">
        <svg viewBox={`0 0 ${S} ${S}`} className="h-[240px] w-[240px] shrink-0" role="img" aria-label="Shareholding">
          {a.map((s, i) => (
            <path key={s.key} d={sector(c, c, 0, R, s.a0, s.a1)} fill={FILL[i]} stroke="rgb(var(--background))" strokeWidth={2.5} strokeLinejoin="round" />
          ))}
          {a.map((s, i) => {
            const [x, y] = pt(c, c, R * (s.value > 40 ? 0.5 : 0.66), s.mid);
            return (
              <text key={s.key} x={x} y={y} textAnchor="middle" dominantBaseline="central" className="num" style={{ fill: ON[i], fontSize: 14, fontWeight: 600 }}>
                {Math.round(s.value)}%
              </text>
            );
          })}
        </svg>
        <Rows slices={slices} className="w-full min-w-0 flex-1" />
      </div>
      <Foot />
    </div>
  );
}

/* ─── E. Ring with funds: a thicker ring, with mutual funds marked inside DIIs ───────── */

export function FundsRing({ slices = RELIANCE }: { slices?: Slice[] }) {
  const S = 220, c = S / 2, R = 92, T = 26;
  const a = angles(slices);
  const dii = a[2];
  const mfEnd = dii.a0 + ((dii.a1 - dii.a0) * MF) / dii.value;
  return (
    <div>
      <Head />
      <div className="flex flex-col items-center">
        <div className="relative h-[220px] w-[220px]">
          <svg viewBox={`0 0 ${S} ${S}`} className="h-full w-full" role="img" aria-label="Shareholding">
            {a.map((s, i) => (
              <path key={s.key} d={sector(c, c, R - T, R, s.a0, s.a1, 3)} fill={FILL[i]} />
            ))}
            {/* Mutual funds: a thin arc just outside the DII slice. */}
            <path d={arc(c, c, R + 7, dii.a0 + 1.2, mfEnd)} fill="none" stroke="rgb(var(--foreground) / 0.55)" strokeWidth={3} strokeLinecap="round" />
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-sm text-muted-foreground">Promoters</span>
            <span className="num font-display text-3xl font-semibold tracking-tight">{slices[0].value.toFixed(2)}%</span>
          </div>
        </div>
      </div>
      <ul className="mt-6">
        {slices.map((s, i) => (
          <li key={s.key}>
            <div className="flex items-baseline gap-3 py-3">
              <span className={cn("h-2.5 w-2.5 shrink-0 self-center rounded-full", DOT[i])} />
              <span className="min-w-0 flex-1 truncate">{s.label}</span>
              <span className="num font-semibold">{s.value.toFixed(2)}%</span>
              <span className="num w-14 text-right text-sm text-muted-foreground">{delta(s.value, s.was)}</span>
            </div>
            {s.key === "dii" && (
              <div className="-mt-1 flex items-baseline gap-3 pb-3 pl-[22px] text-sm text-muted-foreground">
                <span className="h-[3px] w-2.5 shrink-0 self-center rounded-full bg-foreground/55" />
                <span className="min-w-0 flex-1 truncate">Mutual funds</span>
                <span className="num">{MF.toFixed(2)}%</span>
                <span className="w-14" />
              </div>
            )}
          </li>
        ))}
      </ul>
      <Foot />
    </div>
  );
}
