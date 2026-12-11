"use client";
import { useEffect, useRef } from "react";

/**
 * A number whose digits roll to their new value, like X's stock cards.
 * Digits that change slide and blur into place; digits that stay the same
 * don't move. Separators and symbols are plain text. Slots are keyed from
 * the right, so units stay put when the number gains a digit.
 */
export function RollingNumber({ value, className }: { value: string; className?: string }) {
  const chars = value.split("");
  return (
    <span className={className}>
      <span className="sr-only">{value}</span>
      <span aria-hidden className="inline-flex leading-none">
        {chars.map((c, i) => {
          const key = chars.length - i;
          return /\d/.test(c) ? <Digit key={key} d={+c} /> : <span key={key + c}>{c}</span>;
        })}
      </span>
    </span>
  );
}

const DIGITS = "0123456789".split("");

function Digit({ d }: { d: number }) {
  const col = useRef<HTMLSpanElement>(null);
  const prev = useRef(d);
  useEffect(() => {
    if (prev.current === d) return;
    prev.current = d;
    const el = col.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.animate([{ filter: "blur(2.5px)", opacity: 0.6 }, { filter: "blur(0)", opacity: 1 }], { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" });
  }, [d]);
  return (
    <span className="relative inline-block h-[1em] overflow-hidden">
      {/* Invisible copy keeps the slot exactly one digit wide. */}
      <span className="invisible">0</span>
      <span ref={col} className="roll-col absolute inset-x-0 top-0 flex flex-col text-center" style={{ transform: `translateY(${-d}em)` }}>
        {DIGITS.map((x) => (
          <span key={x} className="block h-[1em] leading-none">{x}</span>
        ))}
      </span>
    </span>
  );
}
