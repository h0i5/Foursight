"use client";
import { cn } from "@/app/lib/utils";
import { haptic } from "@/app/lib/haptics";

/**
 * A quiet switch: plain words, the chosen one in full colour and the rest grey.
 * For a secondary filter that sits beside or under a section's main content.
 */
export function TextTabs<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: { value: T; label: React.ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  label?: string;
  className?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className={cn("inline-flex items-center gap-0.5 -ml-[7px] md:-ml-[9px]", className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => {
              if (!on) haptic("select");
              onChange(o.value);
            }}
            className={cn(
              "hit h-8 px-[7px] md:px-[9px] rounded-full text-[13px] transition-colors",
              on ? "text-foreground font-semibold" : "text-muted-foreground font-medium hover:text-foreground"
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
