import { cn } from "@/app/lib/utils";
import { pct, signed, signedRupees } from "@/app/lib/format";

/**
 * Day change in green or red with an arrow. mode "pct" shows only the percentage.
 * unit "points" drops the rupee sign, for indices like the Nifty 50.
 */
export function Change({ change, changePct, mode = "both", unit = "rupees", suffix, className }: { change: number; changePct: number; mode?: "both" | "pct"; unit?: "rupees" | "points"; suffix?: string; className?: string }) {
  const up = change >= 0;
  return (
    <span className={cn("num", up ? "text-positive" : "text-negative", className)}>
      <span className="whitespace-nowrap">
        <span aria-hidden className="mr-1">{up ? "↗" : "↘"}</span>
        {mode === "pct" ? pct(changePct) : `${unit === "points" ? signed(change) : signedRupees(change)} (${pct(changePct)})`}
      </span>
      {/* The suffix may drop to the next line when the text is very large.
          leading-none: its font sits differently on the baseline than the number's, and with the
          line's full line-height it would make the line taller than a line without a suffix. */}
      {suffix && <span className="text-muted-foreground font-sans leading-none"> {suffix}</span>}
    </span>
  );
}
