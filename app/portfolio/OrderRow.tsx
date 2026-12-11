import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import type { Order } from "@/app/lib/api";
import { price, rupees } from "@/app/lib/format";
import { cn } from "@/app/lib/utils";

function when(t: number | null) {
  if (!t) return "";
  return new Date(t).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

/** A trade: direction icon, what and when, and the amount. */
export function OrderRow({ order: o, compact }: { order: Order; compact?: boolean }) {
  const buy = o.side === "BUY";
  const Icon = buy ? ArrowDownLeft : ArrowUpRight;
  return (
    <Link
      href={`/stocks/${encodeURIComponent(o.symbol)}`}
      className="flex items-center gap-3 py-3 -mx-3 px-3 rounded-full hover:bg-muted/70 transition-colors"
    >
      <span className={cn("h-10 w-10 rounded-full grid place-items-center shrink-0", buy ? "bg-positive/10 text-positive" : "bg-negative/10 text-negative")}>
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="font-semibold truncate">
          {buy ? "Bought" : "Sold"} {o.symbol}
        </div>
        <div className="text-sm text-muted-foreground truncate">
          {o.quantity} at ₹{price(o.price)}
          {!compact && o.time ? ` · ${when(o.time)}` : ""}
        </div>
      </div>
      <div className="text-right shrink-0">
        <div className="num font-semibold">{(buy ? "−" : "+") + rupees(o.quantity * o.price)}</div>
        {compact && o.time && <div className="text-sm text-muted-foreground">{when(o.time)}</div>}
      </div>
    </Link>
  );
}
