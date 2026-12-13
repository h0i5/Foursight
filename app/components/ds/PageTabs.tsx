"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/app/lib/utils";
import { haptic } from "@/app/lib/haptics";
import { SLIDE } from "./Segmented";

/**
 * A page's main tabs: words on one hairline, with a short teal bar under the chosen one that
 * slides between them. For splitting a long page into views (a stock's Overview and Filings),
 * not for filters inside a section (TextTabs and Segmented do that).
 *
 * The row sticks under the phone app bar (56px) and the site header (64px) while the page
 * scrolls, edge to edge on phones. When the words don't fit (a narrow phone), the row scrolls
 * sideways, and a tab chosen near an edge is brought fully into view. Switching tabs while it
 * is stuck brings the new view's top to just under it, so a switch never lands in the middle
 * of the other view.
 */
export function PageTabs<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const row = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  const index = options.findIndex((o) => o.value === value);
  const [bar, setBar] = useState<{ x: number; w: number } | null>(null);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const b = buttons.current[index];
    setBar(b ? { x: b.offsetLeft, w: b.offsetWidth } : null);
  }, [index, options.length]);

  useLayoutEffect(() => {
    if (!bar || ready) return;
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, [bar, ready]);

  const pick = (v: T) => {
    if (v === value) return;
    haptic("select");
    const el = row.current;
    const at = mark.current;
    // Stuck: the row sits at its sticky top while its place in the page has scrolled past.
    const top = el ? parseFloat(getComputedStyle(el).top) || 0 : 0;
    const stuck = !!el && !!at && at.getBoundingClientRect().top < top;
    onChange(v);
    // Bring a tab cut off at either edge fully into view, the gutter's width from the edge.
    const b = buttons.current[options.findIndex((o) => o.value === v)];
    if (el && b && el.scrollWidth > el.clientWidth) {
      const pad = parseFloat(getComputedStyle(el).paddingLeft) || 0;
      const br = b.getBoundingClientRect();
      const rr = el.getBoundingClientRect();
      const by = br.left < rr.left + pad ? br.left - rr.left - pad : br.right > rr.right - pad ? br.right - rr.right + pad : 0;
      if (by) el.scrollBy({ left: by, behavior: "smooth" });
    }
    if (stuck && at) {
      const y = at.getBoundingClientRect().top + window.scrollY - top;
      requestAnimationFrame(() => window.scrollTo({ top: y }));
    }
  };

  return (
    <>
      <div ref={mark} aria-hidden />
      <div
        ref={row}
        role="tablist"
        aria-label={label}
        className={cn(
          "sticky top-14 md:top-16 z-30 -mx-4 sm:-mx-6 px-4 sm:px-6 md:mx-0 md:px-0",
          "bg-background/90 backdrop-blur-xl overflow-x-auto no-scrollbar",
          className
        )}
      >
        <div className="relative flex w-max min-w-full gap-6 md:gap-7 border-b border-border">
          {options.map((o, i) => {
            const on = o.value === value;
            return (
              <button
                key={o.value}
                ref={(el) => {
                  buttons.current[i] = el;
                }}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => pick(o.value)}
                className={cn(
                  "hit h-12 text-[15px] font-semibold transition-colors",
                  on ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {o.label}
              </button>
            );
          })}
          {bar && (
            <span
              aria-hidden
              className="absolute -bottom-px left-0 h-[3px] rounded-full bg-brand"
              style={{ width: bar.w, transform: `translateX(${bar.x}px)`, transition: ready ? `transform ${SLIDE}, width ${SLIDE}` : "none" }}
            />
          )}
        </div>
      </div>
    </>
  );
}
