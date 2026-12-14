"use client";
import { useEffect, useState } from "react";
import { getIndexYear } from "@/app/lib/indices";
import { cn } from "@/app/lib/utils";

// One fetch per visit: the footer stays mounted across pages, and a remount reuses this.
let year: Promise<number[]> | null = null;
const loadYear = () => (year ??= getIndexYear("NIFTY").then((p) => p.map((x) => x[1])));

/**
 * The past year of Nifty 50 as thin teal bars rising from the footer's floor, each the mean of
 * its slice of the year. The box is a fixed height and the bars fade in, so nothing moves while
 * they load; if the year can't be read, the space stays empty.
 */
export function ClosingBars({ bars, height }: { bars: number; height: number }) {
  const [closes, setCloses] = useState<number[] | null>(null);
  useEffect(() => {
    let live = true;
    loadYear().then((c) => live && setCloses(c));
    return () => {
      live = false;
    };
  }, []);

  const values: number[] = [];
  if (closes && closes.length >= bars) {
    for (let i = 0; i < bars; i++) {
      const from = Math.floor((i * closes.length) / bars);
      const to = Math.max(from + 1, Math.floor(((i + 1) * closes.length) / bars));
      const s = closes.slice(from, to);
      values.push(s.reduce((t, v) => t + v, 0) / s.length);
    }
  }
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const first = closes?.[0] ?? 0;
  const last = closes?.[closes.length - 1] ?? 0;
  const pct = first ? ((last - first) / first) * 100 : 0;

  return (
    <div className="relative" style={{ height }}>
      <p className={cn("absolute left-0 top-0 flex h-5 items-center gap-1 text-[12px] text-muted-foreground transition-opacity", !values.length && "opacity-0")}>
        Nifty 50, past year
        <span className={cn("num", pct >= 0 ? "text-positive" : "text-negative")}>
          {pct >= 0 ? "+" : ""}
          {pct.toFixed(1)}%
        </span>
      </p>
      <div
        aria-hidden
        className={cn("absolute inset-x-0 bottom-0 flex items-end gap-[3px] transition-opacity duration-500", values.length ? "opacity-100" : "opacity-0")}
        style={{ height: height - 28 }}
      >
        {values.map((v, i) => (
          <span
            key={i}
            className="flex-1 rounded-t-[3px]"
            style={{
              height: `${22 + ((v - lo) / (hi - lo || 1)) * 78}%`,
              background: "linear-gradient(to bottom, rgb(var(--brand) / 0.9), rgb(var(--brand) / 0.12))",
            }}
          />
        ))}
      </div>
    </div>
  );
}
