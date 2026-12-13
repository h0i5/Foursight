"use client";
import { useState } from "react";
import Link from "next/link";
import { ActionLabel } from "@/app/components/ds/ActionLabel";
import { toast } from "@/app/components/ds/Toast";
import { ArrowDownLeft, ArrowUpRight, Ban, Clock, CircleAlert } from "lucide-react";
import { cancelPending, type PendingOrder } from "@/app/lib/api";
import { setPendingStatus, usePending } from "@/app/lib/pending";
import { useMarketStatus } from "@/app/hooks/useMarketStatus";
import { haptic } from "@/app/lib/haptics";
import { price } from "@/app/lib/format";
import { cn } from "@/app/lib/utils";
import { track } from "@/app/lib/analytics";

const REASONS: Record<string, string> = {
  insufficient_funds: "not enough cash at the open",
  insufficient_shares: "you no longer held enough shares",
  no_price: "no price at the open",
};

const DAY = 24 * 3600 * 1000;

function when(t: number | null) {
  if (!t) return "";
  return new Date(t).toLocaleString("en-IN", { weekday: "short", hour: "numeric", minute: "2-digit" }).replace(/\b(am|pm)\b/, (m) => m.toUpperCase());
}

const STATUS: Record<PendingOrder["status"], { label: string; chip: string; circle: string }> = {
  queued: { label: "Waiting", chip: "bg-foreground/[0.07] text-foreground", circle: "bg-muted text-muted-foreground" },
  filled: { label: "Filled", chip: "bg-positive/10 text-positive", circle: "" },
  cancelled: { label: "Cancelled", chip: "bg-muted text-muted-foreground", circle: "bg-muted text-muted-foreground" },
  rejected: { label: "Didn't fill", chip: "bg-negative/10 text-negative", circle: "bg-negative/10 text-negative" },
};

/**
 * Orders placed while the market was closed. Waiting ones stay here with Cancel until the
 * open; for a day after, each shows how it ended (filled, cancelled or why it didn't fill),
 * so nobody has to guess whether an after-hours order went through. Shows nothing when
 * there are none.
 */
export function WaitingOrders({ side = "ALL" }: { side?: "ALL" | "BUY" | "SELL" }) {
  const all = usePending();
  const [busy, setBusy] = useState<number | null>(null);
  // The row someone just cancelled: its status chip rolls into the new word.
  const [changed, setChanged] = useState<number | null>(null);
  const market = useMarketStatus();
  // "Mon 9:15 AM", from "Market closed · opens Mon at 9:15 AM".
  const opens = market && !market.open ? market.label.split(" · ")[1]?.replace(/^opens /, "").replace(" at ", " ") : null;
  // Read once: a row that ages past a day while the page is open can stay until the next visit.
  const [now] = useState(() => Date.now());
  const shown = (all ?? []).filter(
    (r) => (side === "ALL" || r.side === side) && (r.status === "queued" || now - (r.doneAt ?? r.createdAt) < DAY),
  );
  if (!shown.length) return null;
  const count = shown.filter((r) => r.status === "queued").length;

  async function cancel(id: number) {
    setBusy(id);
    haptic("select");
    try {
      const ok = await cancelPending(id);
      // The row itself shows the outcome: its chip rolls to Cancelled (or Filled).
      haptic(ok ? "success" : "error");
      track("order-cancel", { result: ok ? "cancelled" : "already-filled" });
      setChanged(id);
      setPendingStatus(id, ok ? "cancelled" : "filled");
      if (!ok) toast.error({ title: "It filled before you cancelled" });
    } catch {
      haptic("error");
      toast.error({ title: "Couldn't cancel", description: "Try again in a moment" });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="mb-10" aria-label="After-hours orders">
      <h2 className="flex items-baseline justify-between gap-3 text-sm text-muted-foreground pb-2 border-b border-border">
        <span>After-hours orders</span>
        {count > 0 && <span>{count} waiting</span>}
      </h2>
      {shown.map((o) => {
        const s = STATUS[o.status];
        const buy = o.side === "BUY";
        const Icon = o.status === "queued" ? Clock : o.status === "cancelled" ? Ban : o.status === "rejected" ? CircleAlert : buy ? ArrowDownLeft : ArrowUpRight;
        const circle = o.status === "filled" ? (buy ? "bg-positive/10 text-positive" : "bg-negative/10 text-negative") : s.circle;
        const detail =
          o.status === "queued"
            ? `Fills at the open${opens ? `, ${opens}` : ""}`
            : o.status === "filled"
              ? `Filled at ₹${price(o.price ?? 0)} · ${when(o.doneAt)}`
              : o.status === "cancelled"
                ? `Cancelled ${when(o.doneAt)}`
                : `Didn't fill: ${REASONS[o.reason ?? ""] ?? "it couldn't be placed"}`;
        return (
          <div key={o.id} className="flex items-center gap-3 py-3">
            <span className={cn("h-10 w-10 rounded-full grid place-items-center shrink-0", circle)}>
              <Icon className="h-[18px] w-[18px]" />
            </span>
            <div className="min-w-0 flex-1">
              <Link href={`/stocks/${encodeURIComponent(o.symbol)}`} className="block font-semibold truncate hover:underline underline-offset-4">
                {buy ? "Buy" : "Sell"} {o.quantity.toLocaleString("en-IN")} {o.symbol}
              </Link>
              <div className="text-sm text-muted-foreground">{detail}</div>
            </div>
            <div className="shrink-0 flex flex-col items-end gap-1">
              <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap overflow-hidden", s.chip)}>
                <span key={o.status} className={changed === o.id ? "roll-in" : undefined}>
                  {s.label}
                </span>
              </span>
              {o.status === "queued" && (
                <button
                  onClick={() => cancel(o.id)}
                  aria-busy={busy === o.id || undefined}
                  data-acting={busy === o.id || undefined}
                  className="hit text-sm font-medium text-negative hover:underline underline-offset-4"
                >
                  <ActionLabel phase={busy === o.id ? "busy" : "idle"}>Cancel</ActionLabel>
                </button>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}

/**
 * One line pointing to waiting orders, for pages other than order history. Pass a symbol
 * to count only that stock's. Shows nothing when none are waiting.
 */
export function WaitingNote({ symbol, className }: { symbol?: string; className?: string }) {
  const n = (usePending() ?? []).filter((r) => r.status === "queued" && (!symbol || r.symbol === symbol)).length;
  if (!n) return null;
  return (
    <Link
      href="/portfolio/orders"
      className={cn("flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors", className)}
    >
      <Clock className="h-4 w-4 shrink-0" />
      <span className="flex-1">
        {n} {n === 1 ? "order" : "orders"} waiting for the open
      </span>
      <span className="font-medium text-foreground">View</span>
    </Link>
  );
}
