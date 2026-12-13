"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/app/lib/utils";
import { haptic } from "@/app/lib/haptics";
import { SLIDE } from "./Segmented";

/**
 * A page's main tabs: words on one hairline, with a short bar under the chosen one that slides
 * between them. For splitting a long page into views (a stock's Overview and Filings), not for
 * filters inside a section (TextTabs and Segmented do that). `sticky` keeps the row under the
 * app bar while the page scrolls.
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

  return (
    <div role="tablist" aria-label={label} className={cn("relative flex gap-6 border-b border-border", className)}>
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
            onClick={() => {
              if (!on) haptic("select");
              onChange(o.value);
            }}
            className={cn(
              "hit h-11 text-[15px] font-semibold transition-colors",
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
          className="absolute -bottom-px left-0 h-0.5 rounded-full bg-foreground"
          style={{ width: bar.w, transform: `translateX(${bar.x}px)`, transition: ready ? `transform ${SLIDE}, width ${SLIDE}` : "none" }}
        />
      )}
    </div>
  );
}
