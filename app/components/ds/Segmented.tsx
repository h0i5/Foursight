"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/app/lib/utils";
import { haptic } from "@/app/lib/haptics";

type Option<T extends string> = { value: T; label: React.ReactNode; aria?: string };

/** The one motion for every switch: quick, and settles without bouncing. Reduced motion turns it off in globals.css. */
export const SLIDE = "260ms cubic-bezier(0.32, 0.72, 0, 1)";

/**
 * Pill tabs with one selected background that slides between options.
 * "soft" tints the selected pill in brand colour, "solid" uses a raised pill on a grey track.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  look = "soft",
  className,
  label,
  fill,
  size = "md",
}: {
  options: Option<T>[];
  value: T;
  onChange: (v: T) => void;
  look?: "soft" | "solid";
  className?: string;
  label?: string;
  /** "phone": the row spans its container's full width on phones, each option an equal share. */
  fill?: "phone";
  /** "icon": small buttons for icon labels. */
  size?: "md" | "icon";
}) {
  const track = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  // No slide on first paint: the pill appears in place, then moves on later changes.
  const [ready, setReady] = useState(false);
  const index = options.findIndex((o) => o.value === value);

  useLayoutEffect(() => {
    const measure = () => {
      const b = buttons.current[index];
      setPill(b ? { x: b.offsetLeft, w: b.offsetWidth } : null);
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (track.current) ro.observe(track.current);
    return () => ro.disconnect();
  }, [index, options.length]);

  useLayoutEffect(() => {
    if (!pill || ready) return;
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, [pill, ready]);

  return (
    <div
      ref={track}
      role="tablist"
      aria-label={label}
      className={cn(
        "relative inline-flex items-center isolate seg", `seg-${look}`,
        look === "soft" && "gap-1",
        look === "solid" && "bg-muted rounded-full",
        look === "solid" && (size === "icon" ? "p-0.5 gap-0.5" : "p-1"),
        fill === "phone" && "flex w-full md:inline-flex md:w-auto",
        className
      )}
    >
      {pill && (
        <span
          aria-hidden
          className={cn(
            "seg-pill absolute left-0 top-1/2 -z-10 rounded-full pointer-events-none",
            size === "icon" ? "h-7" : "h-8",
            look === "soft" ? "bg-brand/10" : "bg-background shadow-sm"
          )}
          style={{
            width: pill.w,
            transform: `translate(${pill.x}px, -50%)`,
            transition: ready ? `transform ${SLIDE}, width ${SLIDE}` : "none",
          }}
        />
      )}
      {options.map((o, i) => {
        const on = i === index;
        return (
          <button
            key={o.value}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            type="button"
            role="tab"
            aria-selected={on}
            aria-label={o.aria}
            onClick={() => {
              if (!on) haptic("select");
              onChange(o.value);
            }}
            style={{ transition: `color ${SLIDE}, background-color ${SLIDE}` }}
            className={cn(
              "hit rounded-full font-semibold",
              size === "icon" ? "grid place-items-center h-7 w-8" : "px-3.5 h-8 text-[13px]",
              look === "soft" && (on ? "text-brand" : "text-muted-foreground hover:text-foreground hover:bg-muted"),
              look === "solid" && (on ? "text-foreground" : "text-muted-foreground hover:text-foreground"),
              look === "solid" && size === "md" && "flex-1",
              fill === "phone" && "flex-1 md:flex-none"
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
