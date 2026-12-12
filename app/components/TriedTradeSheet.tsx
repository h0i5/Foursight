"use client";

import { useEffect, useState } from "react";
import { Button } from "@/app/components/ds/Button";
import { Sheet } from "@/app/components/ds/Sheet";
import { toast } from "@/app/components/ds/Toast";
import { ACCOUNT_CHANGED, getQuote, placeOrder } from "@/app/lib/api";
import { rupees } from "@/app/lib/format";
import { haptic } from "@/app/lib/haptics";
import { PENDING_CHANGED } from "@/app/lib/pending";
import { clearTriedTrade, readTriedTrade, type TriedTrade } from "@/app/lib/tried-trade";

/**
 * After sign-up, offers the practice trade they tried on the landing page. Nothing is
 * bought until they tap Buy, at today's price. A sheet, so the page under it never moves.
 */
export function TriedTradeSheet() {
  const [trade, setTrade] = useState<TriedTrade | null>(null);
  const [ltp, setLtp] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const t = readTriedTrade();
    if (!t) return clearTriedTrade();
    setTrade(t);
    setOpen(true);
    getQuote(t.symbol)
      .then((q) => q.ltp > 0 && setLtp(q.ltp))
      .catch(() => {});
  }, []);

  if (!trade) return null;
  const { symbol, quantity } = trade;

  const close = () => {
    clearTriedTrade();
    setOpen(false);
  };

  const buy = async () => {
    if (busy) return;
    setBusy(true);
    haptic("select");
    const res = await placeOrder("BUY", symbol, quantity);
    setBusy(false);
    haptic(res === "ok" || res === "queued" ? "success" : "error");
    if (res === "queued") {
      toast.info({ title: `Buy order for ${quantity} ${symbol} placed`, description: "It fills when the market opens", action: { label: "View", href: "/portfolio/orders" } });
      window.dispatchEvent(new Event(PENDING_CHANGED));
    } else if (res === "ok") {
      toast.success({ title: `Bought ${quantity} ${symbol}`, action: { label: "View", href: "/portfolio" } });
      window.dispatchEvent(new Event(ACCOUNT_CHANGED));
    } else if (res === "insufficient") {
      toast.error({ title: "Not enough cash for this order" });
    } else if (res === "signedOut") {
      return toast.error({ title: "Sign in again to place orders" });
    } else {
      return toast.error({ title: "The order didn't go through. Try again." });
    }
    close();
  };

  return (
    <Sheet open={open} onClose={close} title="Buy the trade you tried?">
      <p className="text-muted-foreground">
        {quantity} {symbol}
        {ltp ? <>, about {rupees(ltp * quantity)} at today&apos;s price</> : null}. It comes out of your ₹2.5 lakh.
      </p>
      <div className="mt-6 flex gap-3 pb-2">
        <Button size="lg" className="flex-1" onClick={buy} disabled={busy}>
          Buy {quantity} {symbol}
        </Button>
        <Button size="lg" variant="secondary" onClick={close}>
          Not now
        </Button>
      </div>
    </Sheet>
  );
}
