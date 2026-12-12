"use client";
import { useEffect, useRef } from "react";
import { cn } from "@/app/lib/utils";
import { HOLD_KEY as KEY } from "@/app/lib/hold";

/*
 * Hold: keeps a block the same height while its data loads, for blocks whose height depends on
 * the account (holdings, orders, watchlist). Once the data is in, the block's height is saved in
 * this browser with the window width. On the next load at that width, HOLD_SCRIPT (app/lib/hold.ts, inline in
 * <head>, so before the first paint) sets --hold-<id> on <html>, and the loading block takes
 * exactly that height. So a returning user sees no jump unless their data really changed.
 *
 * Give the fallback the same shape as the content (see Skeleton.tsx). <RowSkeleton hold={id}>
 * fills the held height with rows.
 */

function remember(id: string, h: number) {
  try {
    const m = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    const w = window.innerWidth;
    if (m[id]?.w === w && m[id]?.h === h) return;
    m[id] = { w, h };
    localStorage.setItem(KEY, JSON.stringify(m));
    // Keep this load's later skeletons (a retry, a client-side visit) in step too.
    document.documentElement.style.setProperty(`--hold-${id}`, `${h}px`);
    document.documentElement.setAttribute(`data-hold-${id}`, "");
  } catch {}
}

function forget(id: string) {
  try {
    const m = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    if (!(id in m)) return;
    delete m[id];
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch {}
}

export function Hold({
  id,
  ready,
  fallback,
  children,
  collapse,
  className,
}: {
  /** Letters, digits, dashes and underscores; unique on the site. */
  id: string;
  /**
   * For a block that is often absent (your position in a stock you may not hold): while loading
   * with nothing saved, take no room at all, not even the parent's gap.
   */
  collapse?: boolean;
  ready: boolean;
  fallback: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!ready || !el) return;
    const save = () => {
      // Nothing inside (a block that turned out absent): next time, take no room.
      if (collapse && !el.childElementCount) return forget(id);
      // Not shown (the other sign-in branch, a hidden tab): nothing to learn.
      if (!el.getClientRects().length) return;
      remember(id, Math.round(el.getBoundingClientRect().height));
    };
    const ro = new ResizeObserver(save);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ready, id, collapse]);

  if (!ready) {
    return (
      <>
        {collapse && <style>{`html:not([data-hold-${id}]) #hold-${id}{display:none}`}</style>}
        <div id={collapse ? `hold-${id}` : undefined} aria-busy className={cn("overflow-hidden", className)} style={{ height: `var(--hold-${id})` }}>
          {fallback}
        </div>
      </>
    );
  }
  // flow-root, like the loading box (overflow-hidden): a child's top or bottom margin stays inside
  // the block in both states, so the saved height is the height the block really takes.
  return (
    <div ref={ref} className={cn("flow-root", className)}>
      {children}
    </div>
  );
}
