"use client";
import { Reveal } from "@/app/components/ds/AutoHeight";
import { PENDING_CHANGED } from "@/app/lib/pending";
import { useEffect, useRef, useState } from "react";
import { ActionLabel, useAction } from "@/app/components/ds/ActionLabel";
import { toast } from "@/app/components/ds/Toast";
import { Minus, Plus } from "lucide-react";
import { Segmented } from "@/app/components/ds/Segmented";
import { Button, LinkButton } from "@/app/components/ds/Button";
import { haptic } from "@/app/lib/haptics";
import { ACCOUNT_CHANGED, getAccount, getOrders, ordersWaitForOpen, placeOrder, MAX_ORDER_QUANTITY, type Account } from "@/app/lib/api";
import { analyticsOn, track } from "@/app/lib/analytics";
import { rupees, price } from "@/app/lib/format";
import { cn } from "@/app/lib/utils";
import { deliveryCharges } from "@/app/lib/charges";
import { useMarketStatus } from "@/app/hooks/useMarketStatus";
import { ReceiptInstall } from "@/app/components/pwa/InstallPrompt";
import { Tooltip } from "@/app/components/ds/Tooltip";

const FIRST_ORDER_CHECKED = "fs:first-order-checked";

/**
 * Sends "first-order" when this was the account's first order. Asks the server once per
 * browser, and only while analytics is on, so it costs at most one small read.
 */
async function noteFirstOrder(queued: boolean) {
  if (!analyticsOn()) return;
  try {
    if (localStorage.getItem(FIRST_ORDER_CHECKED)) return;
    localStorage.setItem(FIRST_ORDER_CHECKED, "1");
  } catch {
    return;
  }
  // A filled order is already in the history; a queued one isn't yet.
  const page = await getOrders(undefined, 2).catch(() => null);
  if (page && page.orders.length === (queued ? 0 : 1)) track("first-order", { queued });
}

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
  const action = useAction({ hold: 520 });
  const busy = action.phase !== "idle";
  // After an order goes through, the form gives way to a receipt in the same space.
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const [height, setHeight] = useState<number>();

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

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (qty <= 0 || busy) return;
    // A light tap as the order goes, while the finger is still on the button.
    haptic("select");
    let res: Awaited<ReturnType<typeof placeOrder>> = "error";
    const placed = { side, qty, symbol, price: ltp };
    action.run(
      async () => {
        res = await placeOrder(side, symbol, qty);
        if (res === "ok" || res === "queued") {
          const queued = res === "queued";
          track("order", { side: side.toLowerCase(), source: "web", queued });
          noteFirstOrder(queued);
          return true;
        }
        track("order-failed", {
          side: side.toLowerCase(),
          reason: res === "signedOut" ? "signed-out" : res === "insufficient" ? (buy ? "not-enough-cash" : "not-enough-shares") : "error",
        });
        if (res === "signedOut") toast.error({ title: "Sign in again to trade" });
        else if (res === "insufficient") {
          toast.error(buy ? { title: "Not enough cash", description: `You have ${acct ? rupees(acct.cash) : "less than this order"}` } : { title: "Not enough shares", description: acct ? `You hold ${shares(held)}` : undefined });
          refresh();
        } else toast.error({ title: "Order didn't go through", description: "Try again in a moment" });
        return false;
      },
      () => {
        // Keep the box the size the form was, so nothing below or around it moves.
        setHeight(form.current?.offsetHeight);
        setReceipt({ ...placed, queued: res === "queued" });
        if (res === "queued") window.dispatchEvent(new Event(PENDING_CHANGED));
        else {
          refresh();
          window.dispatchEvent(new Event(ACCOUNT_CHANGED));
        }
      }
    );
  }

  // Choosing the other side (or another stock) starts a new order.
  const [orderFor, setOrderFor] = useState(side + symbol);
  if (orderFor !== side + symbol) {
    setOrderFor(side + symbol);
    setReceipt(null);
  }

  if (receipt)
    return (
      <OrderReceipt
        r={receipt}
        style={{ minHeight: height }}
        onDone={() => {
          setReceipt(null);
          onDone?.();
        }}
      />
    );

  return (
    <form ref={form} onSubmit={submit} className="flex flex-col gap-5">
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
            className="btn-raise h-12 w-12 shrink-0 grid place-items-center rounded-full bg-muted hover:bg-foreground/10"
          >
            <Minus className="h-4 w-4" />
          </button>
          <input
            id="qty"
            autoFocus={autoFocus}
            inputMode="numeric"
            value={qty || ""}
            onChange={(e) => setQty(Math.min(MAX_ORDER_QUANTITY, Math.max(0, Math.floor(Number(e.target.value.replace(/\D/g, "")) || 0))))}
            className="well num h-12 flex-1 min-w-0 text-center text-2xl font-semibold rounded-full bg-muted outline-none focus:ring-2 focus:ring-brand/40"
          />
          <button
            type="button"
            aria-label="One more"
            onClick={() => setQty((q) => Math.min(MAX_ORDER_QUANTITY, q + 1))}
            className="btn-raise h-12 w-12 shrink-0 grid place-items-center rounded-full bg-muted hover:bg-foreground/10"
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
          <Tooltip content="Securities transaction tax, stamp duty, exchange and SEBI fees, and GST. Foursight doesn't charge these.">
            <dt
              tabIndex={0}
              className="text-muted-foreground cursor-default underline decoration-dotted decoration-muted-foreground/50 underline-offset-4 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Charges on a real trade
            </dt>
          </Tooltip>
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
              ? "Market closed. This fills at the open, and you can cancel until then."
              : "Market closed. This fills now at the last price."}
          </p>
        </Reveal>
        <Button type="submit" size="lg" className="w-full" variant={buy ? "primary" : "danger"} disabled={qty <= 0 || tooMuch} {...action.buttonProps}>
          <ActionLabel phase={action.phase}>{`${buy ? "Buy" : "Sell"} ${qty || ""} ${symbol}`}</ActionLabel>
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

type Receipt = { side: Side; qty: number; symbol: string; price: number; queued: boolean };

/**
 * What an order came to, shown where the form was: a mark that settles and draws its tick,
 * then what happened in one line and the money in another. Done goes back (or closes the
 * sheet); the second button goes where the order now lives.
 */
function OrderReceipt({ r, style, onDone }: { r: Receipt; style?: React.CSSProperties; onDone: () => void }) {
  const buy = r.side === "BUY";
  const total = r.qty * r.price;
  const n = r.qty.toLocaleString("en-IN");
  const title = r.queued ? `${buy ? "Buy" : "Sell"} order placed` : `${buy ? "Bought" : "Sold"} ${n} ${r.symbol}`;
  const line = r.queued ? `${n} ${r.symbol}, fills when the market opens` : `${rupees(total)} at ₹${price(r.price)} a share`;
  const doneRef = useRef<HTMLButtonElement>(null);
  useEffect(() => doneRef.current?.focus({ preventScroll: true }), []);
  return (
    <div style={style} className="flex flex-col items-center justify-center text-center py-4" role="status" aria-live="polite">
      <span className={cn("receipt-mark", r.queued ? "bg-muted text-foreground" : "bg-brand text-brand-foreground")}>
        <svg width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" className="relative">
          {r.queued ? (
            <>
              <circle cx="17" cy="17" r="10.5" strokeWidth="2.6" opacity="0.9" />
              <path d="M17 11.5V17l3.6 2.4" pathLength={1} strokeWidth="2.6" />
            </>
          ) : (
            <path d="M9.5 17.5l5 5 10-11" pathLength={1} />
          )}
        </svg>
      </span>
      <p className="receipt-line mt-6 font-display text-2xl font-semibold tracking-tight" style={{ animationDelay: "300ms" }}>
        {title}
      </p>
      <p className="receipt-line mt-1.5 num text-muted-foreground" style={{ animationDelay: "380ms" }}>
        {line}
      </p>
      <div className="receipt-line mt-8 grid w-full grid-cols-2 gap-3" style={{ animationDelay: "460ms" }}>
        <LinkButton
          href={r.queued ? "/portfolio/orders" : "/portfolio"}
          variant="secondary"
          size="lg"
          onClick={onDone}
        >
          {r.queued ? "View order" : "Portfolio"}
        </LinkButton>
        <Button ref={doneRef} type="button" size="lg" onClick={onDone}>
          Done
        </Button>
      </div>
      <ReceiptInstall className="receipt-line mt-6" style={{ animationDelay: "540ms" }} />
    </div>
  );
}
