"use client";
import { cn } from "@/app/lib/utils";
import { haptic } from "@/app/lib/haptics";

type Option<T extends string> = { value: T; label: string };

/** Pill tabs. "soft" tints the active pill in brand colour, "solid" uses a raised white pill. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  look = "soft",
  className,
  label,
  fill,
}: {
  options: Option<T>[];
  value: T;
  onChange: (v: T) => void;
  look?: "soft" | "solid";
  className?: string;
  label?: string;
  /** "phone": the row spans its container's full width on phones, each option an equal share. */
  fill?: "phone";
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn(
        "inline-flex items-center gap-1",
        fill === "phone" && "flex w-full md:inline-flex md:w-auto",
        look === "solid" && "bg-muted rounded-full p-1",
        className
      )}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={on}
            onClick={() => {
              if (!on) haptic("select");
              onChange(o.value);
            }}
            className={cn(
              "hit rounded-full px-3.5 h-8 text-[13px] font-semibold transition-colors",
              look === "soft" &&
                (on ? "bg-brand/10 text-brand" : "text-muted-foreground hover:text-foreground hover:bg-muted"),
              look === "solid" &&
                (on ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"),
              look === "solid" && "flex-1",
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
