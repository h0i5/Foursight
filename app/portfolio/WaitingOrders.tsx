"use client";
import { useEffect, useState } from "react";
import { toast } from "@/app/components/ds/Toast";
import { Clock } from "lucide-react";
import { cancelPending, getPending, type PendingOrder } from "@/app/lib/api";
import { useMarketStatus } from "@/app/hooks/useMarketStatus";
import { haptic } from "@/app/lib/haptics";
import { price } from "@/app/lib/format";

const REASONS: Record<string, string> = {
  insufficient_funds: "Not enough cash at the open",
  insufficient_shares: "You no longer held enough shares",
  no_price: "No price at the open",
};

/**
 * Orders placed while the market was closed: waiting ones with Cancel, and any that
 * didn't fill in the last day, with why. Shows nothing when there are none.
 */
export function WaitingOrders() {
  const [rows, setRows] = useState<PendingOrder[]>([]);
  const [busy, setBusy] = useState<number | null>(null);
  const market = useMarketStatus();

  useEffect(() => {
    // Rejected orders older than a day are dropped here, when they load, so rendering stays pure.
    getPending()
      .then((all) => {
        const dayAgo = Date.now() - 24 * 3600 * 1000;
        setRows(all.filter((r) => r.status === "queued" || (r.status === "rejected" && (r.doneAt ?? 0) > dayAgo)));
      })
      .catch(() => setRows([]));
  }, []);

  const shown = rows.filter((r) => r.status === "queued" || r.status === "rejected");
  if (!shown.length) return null;

  async function cancel(id: number) {
    setBusy(id);
    haptic("select");
    try {
      const ok = await cancelPending(id);
      setRows((rs) => rs.map((r) => (r.id === id ? { ...r, status: ok ? "cancelled" : "filled" } : r)));
      if (ok) toast.success({ title: "Order cancelled" });
      else toast.error({ title: "That order has already filled" });
    } catch {
      toast.error({ title: "Couldn't cancel. Try again." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="mb-10">
      <h2 className="text-sm text-muted-foreground pb-2 border-b border-border">
        Waiting for the open{market && !market.open ? ` · ${market.label.replace(/^Market closed( for [^·]+)? · /, "")}` : ""}
      </h2>
      {shown.map((o) => (
        <div key={o.id} className="flex items-center gap-3 py-3">
          <span className="h-10 w-10 rounded-full grid place-items-center shrink-0 bg-muted text-muted-foreground">
            <Clock className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="font-semibold truncate">
              {o.side === "BUY" ? "Buy" : "Sell"} {o.quantity} {o.symbol}
            </div>
            <div className="text-sm text-muted-foreground truncate">
              {o.status === "queued"
                ? "Fills at the opening price"
                : `Didn't fill: ${REASONS[o.reason ?? ""] ?? "it couldn't be placed"}${o.price ? ` (₹${price(o.price)})` : ""}`}
            </div>
          </div>
          {o.status === "queued" && (
            <button
              onClick={() => cancel(o.id)}
              disabled={busy === o.id}
              className="hit shrink-0 text-sm font-medium text-negative hover:underline underline-offset-4 disabled:opacity-50"
            >
              {busy === o.id ? "Cancelling…" : "Cancel"}
            </button>
          )}
        </div>
      ))}
    </section>
  );
}
