"use client";
import { Reveal } from "@/app/components/ds/AutoHeight";
import { PENDING_CHANGED } from "@/app/lib/pending";
import { useEffect, useState } from "react";
import { toast } from "@/app/components/ds/Toast";
import { Minus, Plus } from "lucide-react";
import { Segmented } from "@/app/components/ds/Segmented";
import { Button } from "@/app/components/ds/Button";
import { haptic } from "@/app/lib/haptics";
import { ACCOUNT_CHANGED, getAccount, ordersWaitForOpen, placeOrder, MAX_ORDER_QUANTITY, type Account } from "@/app/lib/api";
import { rupees, price } from "@/app/lib/format";
import { cn } from "@/app/lib/utils";
import { deliveryCharges } from "@/app/lib/charges";
import { useMarketStatus } from "@/app/hooks/useMarketStatus";

export type Side = "BUY" | "SELL";

const shares = (n: number) => `${n} ${n === 1 ? "share" : "shares"}`;

/** Buy or sell form. Used inline beside the chart on desktop and inside a sheet on phones. */
export function OrderTicket({
  symbol,
  ltp,
  side,
  onSide,
  onDone,
  autoFocus,
}: {
  symbol: string;
  ltp: number;
  side: Side;
  onSide: (s: Side) => void;
  onDone?: () => void;
  autoFocus?: boolean;
}) {
  const [qty, setQty] = useState(1);
  const [acct, setAcct] = useState<Account | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = () => getAccount(0).then(setAcct).catch(() => setAcct(null));
  useEffect(() => {
    refresh();
  }, [symbol]);

  const held = acct?.holdings.find((h) => h.symbol === symbol)?.quantity ?? 0;
  const total = qty * ltp;
  // Until the account loads (or if it can't), don't block either side: the server checks
  // cash and holdings on every order anyway.
  const tooMuch = acct == null ? false : side === "BUY" ? total > acct.cash : qty > held;
  const buy = side === "BUY";
  const market = useMarketStatus();
  // Asked once the market's closed, so the note says what the server will really do.
  const [waits, setWaits] = useState(false);
  const closed = market != null && !market.open;
  useEffect(() => {
    if (closed) ordersWaitForOpen().then(setWaits);
  }, [closed]);
  const charges = deliveryCharges(side, total).total;
  // The most this order can be: what the cash covers when buying, what's held when selling.
  const max = buy
    ? acct && ltp > 0
      ? Math.min(MAX_ORDER_QUANTITY, Math.floor(acct.cash / ltp))
      : 0
    : Math.min(MAX_ORDER_QUANTITY, held);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (qty <= 0 || busy) return;
    setBusy(true);
    // A light tap as the order goes, while the finger is still on the button.
    haptic("select");
    const res = await placeOrder(side, symbol, qty);
    setBusy(false);
    haptic(res === "ok" ? "success" : "error");
    if (res === "queued") {
      toast.info({ title: `${buy ? "Buy" : "Sell"} order for ${qty} ${symbol} placed`, description: "It fills when the market opens", action: { label: "View", href: "/portfolio/orders" } });
      window.dispatchEvent(new Event(PENDING_CHANGED));
      onDone?.();
    } else if (res === "ok") {
      toast.success({ title: `${buy ? "Bought" : "Sold"} ${qty} ${symbol}`, action: { label: "View", href: "/portfolio" } });
      refresh();
      window.dispatchEvent(new Event(ACCOUNT_CHANGED));
      onDone?.();
    } else if (res === "signedOut") {
      toast.error({ title: "Sign in again to place orders" });
    } else if (res === "insufficient") {
      toast.error({ title: buy ? "Not enough cash for this order" : acct ? `You hold ${shares(held)} of ${symbol}` : `You don't hold that many ${symbol}` });
      refresh();
    } else {
      toast.error({ title: "The order didn't go through. Try again." });
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <Segmented
        look="solid"
        className="w-full"
        label="Order side"
        value={side}
        onChange={onSide}
        options={[
          { value: "BUY", label: "Buy" },
          { value: "SELL", label: "Sell" },
        ]}
      />

      <div>
        <div className="flex items-center justify-between">
          <label htmlFor="qty" className="text-sm text-muted-foreground">
            Shares
          </label>
          {max > 0 && (
            <button
              type="button"
              onClick={() => {
                haptic("select");
                setQty(max);
              }}
              className="text-sm font-medium text-brand hover:underline underline-offset-4"
            >
              Max {max}
            </button>
          )}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            aria-label="One less"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            className="h-12 w-12 shrink-0 grid place-items-center rounded-full bg-muted hover:bg-foreground/10"
          >
            <Minus className="h-4 w-4" />
          </button>
          <input
            id="qty"
            autoFocus={autoFocus}
            inputMode="numeric"
            value={qty || ""}
            onChange={(e) => setQty(Math.min(MAX_ORDER_QUANTITY, Math.max(0, Math.floor(Number(e.target.value.replace(/\D/g, "")) || 0))))}
            className="num h-12 flex-1 min-w-0 text-center text-2xl font-semibold rounded-full bg-muted outline-none focus:ring-2 focus:ring-brand/40"
          />
          <button
            type="button"
            aria-label="One more"
            onClick={() => setQty((q) => Math.min(MAX_ORDER_QUANTITY, q + 1))}
            className="h-12 w-12 shrink-0 grid place-items-center rounded-full bg-muted hover:bg-foreground/10"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>

      <dl className="text-sm">
        <div className="flex justify-between py-2.5 border-b border-border">
          <dt className="text-muted-foreground">Market price</dt>
          <dd className="num">₹{price(ltp)}</dd>
        </div>
        <div className="flex justify-between py-2.5 border-b border-border">
          <dt className="text-muted-foreground">{buy ? "Cash available" : "Shares you hold"}</dt>
          <dd className="num">{acct ? (buy ? rupees(acct.cash) : held) : "–"}</dd>
        </div>
        <div className="flex justify-between py-2.5 border-b border-border">
          <dt className="text-muted-foreground" title="Securities transaction tax, stamp duty, exchange and SEBI fees, and GST. Foursight doesn't charge these.">
            Charges on a real trade
          </dt>
          <dd className="num text-muted-foreground">{total > 0 ? `≈ ${rupees(charges)}` : "–"}</dd>
        </div>
        <div className="flex justify-between py-2.5">
          <dt className="font-semibold">Estimated total</dt>
          <dd className={cn("num font-semibold", tooMuch && "text-negative")}>{rupees(total)}</dd>
        </div>
      </dl>

      <div>
        <Reveal show={closed}>
          <p className="text-sm text-muted-foreground pb-3">
            {waits
              ? "The market's closed, so this order waits and fills at the open. You can cancel it until then."
              : "The market's closed, so this fills now at the last price."}
          </p>
        </Reveal>
        <Button type="submit" size="lg" className="w-full" variant={buy ? "primary" : "danger"} disabled={busy || qty <= 0 || tooMuch}>
          {busy ? "Placing order…" : `${buy ? "Buy" : "Sell"} ${qty || ""} ${symbol}`}
        </Button>
        <Reveal show={tooMuch}>
          <p className="text-sm text-negative text-center pt-3">
            {buy ? "That's more than your cash." : held ? `You hold ${shares(held)}.` : `You don't hold any ${symbol}.`}
          </p>
        </Reveal>
      </div>
    </form>
  );
}
