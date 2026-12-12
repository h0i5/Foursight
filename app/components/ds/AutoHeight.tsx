"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/app/lib/utils";
import { SLIDE } from "./Segmented";

/**
 * Follows the height of its content with the same quick slide as the switches, so a list
 * that gets longer or shorter (a new tab, a filter, fewer search results) grows or shrinks
 * instead of jumping. The first height is taken as it is, with no slide. Reduced motion
 * turns the slide off (globals.css). `off` hands the height back to the layout.
 */
export function useAutoHeight<T extends HTMLElement = HTMLDivElement>(off = false) {
  const inner = useRef<T>(null);
  const [h, setH] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const el = inner.current;
    if (off || !el) {
      setH(null);
      setReady(false);
      return;
    }
    const measure = () => setH(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [off]);

  useEffect(() => {
    if (h == null || ready) return;
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, [h, ready]);

  const style: React.CSSProperties | undefined =
    h == null ? undefined : { height: h, transition: ready ? `height ${SLIDE}` : "none" };
  return { inner, style };
}

/**
 * A box whose height slides to fit what's in it. It clips while it slides, so it takes
 * .row-bleed: room at the sides for the row highlight, which would otherwise lose its corners.
 */
export function AutoHeight({ children, className }: { children: React.ReactNode; className?: string }) {
  const { inner, style } = useAutoHeight();
  return (
    <div className={cn("overflow-hidden row-bleed", className)} style={style}>
      <div ref={inner} className="flow-root">
        {children}
      </div>
    </div>
  );
}

/**
 * Opens to fit its content when `show` turns on and closes to nothing when it turns off,
 * keeping the last content in view while it closes.
 */
export function Reveal({ show, children, className }: { show: boolean; children: React.ReactNode; className?: string }) {
  // The last content shown, kept on screen while it closes.
  const [kept, setKept] = useState(children);
  if (show && kept !== children) setKept(children);
  return (
    <div
      aria-hidden={!show}
      className={cn("grid", className)}
      style={{ gridTemplateRows: show ? "1fr" : "0fr", opacity: show ? 1 : 0, transition: `grid-template-rows ${SLIDE}, opacity ${SLIDE}` }}
    >
      {/* Clips while it opens and closes; .row-bleed keeps room for a row's rounded highlight. */}
      <div className="min-h-0 overflow-hidden row-bleed">{show ? children : kept}</div>
    </div>
  );
}
