"use client";
import { useEffect, useRef } from "react";

/**
 * A number whose changed digits swap in place: the old digit blurs out while
 * the new one sharpens in, in the same cell, so nothing moves up or down and
 * the blur is never cut off. Digits that didn't change stay still. Digits are
 * keyed from the right, so the ones place stays the ones place as the number
 * grows. Each digit sits in a fixed-width cell, so the number keeps its width
 * as digits change even in fonts without tabular figures.
 */
export function RollingNumber({ value, className }: { value: string; className?: string }) {
  const chars = value.split("");
  return (
    <span className={className}>
      <span className="sr-only">{value}</span>
      <span aria-hidden>
        {chars.map((c, i) => {
          const key = chars.length - i;
          return /\d/.test(c) ? <Digit key={key} d={c} /> : <span key={key + c}>{c}</span>;
        })}
      </span>
    </span>
  );
}

// A settled change fades over ~360ms; during a scrub each new value interrupts the last.
const SLOW = 360;
const FAST = 160;

function Digit({ d }: { d: string }) {
  const cell = useRef<HTMLSpanElement>(null);
  const prev = useRef(d);
  const last = useRef(0);

  useEffect(() => {
    const old = prev.current;
    prev.current = d;
    const el = cell.current;
    if (old === d || !el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // A fast scrub changes digits every frame: shorten the swap so it keeps
    // up with the finger, and drop any swap still running.
    const now = performance.now();
    const ms = now - last.current < 120 ? FAST : SLOW;
    last.current = now;
    el.querySelectorAll("[data-out]").forEach((n) => n.remove());
    el.getAnimations().forEach((a) => a.cancel());

    const out = document.createElement("span");
    out.dataset.out = "";
    out.textContent = old;
    out.style.cssText = "position:absolute;inset:0;pointer-events:none";
    el.appendChild(out);
    const ease = "cubic-bezier(.16,1,.3,1)"; // ease-out
    out
      .animate([{ opacity: 1, filter: "blur(0)" }, { opacity: 0, filter: "blur(4px)" }], { duration: ms, easing: ease, fill: "forwards" })
      .finished.then(() => out.remove(), () => out.remove());
    el.firstElementChild?.animate([{ opacity: 0, filter: "blur(4px)" }, { opacity: 1, filter: "blur(0)" }], { duration: ms, easing: ease });
  }, [d]);

  return (
    // A fixed-width cell: the display font's digits differ in width, so without it the
    // number would shift sideways as it changes under a finger or a live update.
    <span ref={cell} className="relative inline-block text-center" style={{ width: "0.625em" }}>
      <span className="inline-block">{d}</span>
    </span>
  );
}
