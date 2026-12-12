"use client";
import { useEffect, useRef } from "react";

/**
 * A number whose changed digits swap in place. While a chart is being scrubbed (snap), digits
 * change at once with no animation, the way X's stock chart does it: the number is always one
 * sharp value under the finger, never two overlapping ones. Other changes (a live tick, letting
 * go of the chart) get one short swap: the old digit blurs out while the new one sharpens in, and
 * a newer change cancels it outright, so two digits never stack. Digits are keyed from the
 * right, so the ones place stays the ones place as the number grows. Each digit sits in a
 * fixed-width cell, so the number keeps its width as digits change.
 */
export function RollingNumber({ value, snap = false, className }: { value: string; snap?: boolean; className?: string }) {
  const chars = value.split("");
  return (
    <span className={className}>
      <span className="sr-only">{value}</span>
      <span aria-hidden>
        {chars.map((c, i) => {
          const key = chars.length - i;
          return /\d/.test(c) ? <Digit key={key} d={c} snap={snap} /> : <span key={key + c}>{c}</span>;
        })}
      </span>
    </span>
  );
}

const MS = 240;

function Digit({ d, snap }: { d: string; snap: boolean }) {
  const cell = useRef<HTMLSpanElement>(null);
  const prev = useRef(d);

  useEffect(() => {
    const old = prev.current;
    prev.current = d;
    const el = cell.current;
    if (old === d || !el) return;

    // Whatever was still fading goes now: only one digit ever shows in the cell.
    el.querySelectorAll("[data-out]").forEach((g) => g.remove());
    el.firstElementChild?.getAnimations().forEach((a) => a.cancel());
    if (snap || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const out = document.createElement("span");
    out.dataset.out = "";
    out.textContent = old;
    out.style.cssText = "position:absolute;inset:0;pointer-events:none";
    el.appendChild(out);
    const ease = "cubic-bezier(.16,1,.3,1)"; // ease-out
    out
      .animate([{ opacity: 1, filter: "blur(0)" }, { opacity: 0, filter: "blur(3px)" }], { duration: MS, easing: ease, fill: "forwards" })
      .finished.then(() => out.remove(), () => out.remove());
    el.firstElementChild?.animate([{ opacity: 0, filter: "blur(3px)" }, { opacity: 1, filter: "blur(0)" }], { duration: MS, easing: ease });
  }, [d, snap]);

  return (
    // A fixed-width cell: the display font's digits differ in width, so without it the
    // number would shift sideways as it changes under a finger or a live update.
    <span ref={cell} className="relative inline-block text-center" style={{ width: "0.625em" }}>
      <span className="inline-block">{d}</span>
    </span>
  );
}
