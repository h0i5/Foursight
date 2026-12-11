import { cn } from "@/app/lib/utils";
import { pct, signed, signedRupees } from "@/app/lib/format";

/** Day change in green or red with an arrow. mode "pct" shows only the percentage; unit "points" drops the ₹ for indices. */
export function Change({ change, changePct, mode = "both", suffix, unit = "rupees", className }: { change: number; changePct: number; mode?: "both" | "pct"; suffix?: string; unit?: "rupees" | "points"; className?: string }) {
  const up = change >= 0;
  return (
    <span className={cn("num whitespace-nowrap", up ? "text-positive" : "text-negative", className)}>
      <span aria-hidden className="mr-1">{up ? "↗" : "↘"}</span>
      {mode === "pct" ? pct(changePct) : `${unit === "points" ? signed(change) : signedRupees(change)} (${pct(changePct)})`}
      {suffix && <span className="text-muted-foreground font-sans"> {suffix}</span>}
    </span>
  );
}
