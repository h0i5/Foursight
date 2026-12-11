"use client";
import Loading from "@/app/components/Loading";
import { AccountError, MAX_ORDER_QUANTITY, parseQuantity, sell } from "@/app/lib/api";
import { useState } from "react";
import { sileo } from "sileo";

export default function SellPopup(props: any) {
  const symbol = decodeURIComponent(props.symbol || "");
  const onClose = props.onClose || (() => {});

  // Shares are whole numbers; the raw text is kept so the box can be cleared.
  const [input, setInput] = useState("");
  const quantity = parseQuantity(input) ?? 0;
  const [loading, setLoading] = useState(false);

  async function handleSell(e: any) {
    e.preventDefault();
    if (loading) return;
    if (quantity <= 0) {
      sileo.error({ title: `Enter a whole number of shares, up to ${MAX_ORDER_QUANTITY.toLocaleString("en-IN")}` });
      return;
    }
    setLoading(true);
    try {
      await sell(symbol, quantity);
      sileo.success({ title: `Successfully sold ${quantity} ${symbol}` });
      setInput("");
      setTimeout(onClose, 500);
    } catch (err) {
      sileo.error({ title: err instanceof AccountError ? err.message : "Failed to sell the stock" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-card p-6 min-w-[320px]">
      <div className="mb-6">
        <h1 className="text-xl font-bold font-mono text-negative mb-2">
          SELL
        </h1>
        <h2 className="text-lg font-semibold text-foreground">
          {props.companyName}
        </h2>
      </div>
      <div className="mb-6 text-sm font-mono text-foreground/70">
        LTP: <span className="text-foreground">₹{props.ltp}</span>
      </div>
      <form onSubmit={handleSell}>
        <div className="flex flex-col gap-4">
          <div>
            <label className="text-xs font-mono text-foreground/60 uppercase tracking-wider mb-2 block">
              Quantity
            </label>
            <input
              type="number"
              className="w-full border border-border px-3 py-2 text-sm font-mono text-foreground focus:outline-none focus:border-foreground transition-colors"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              min="1"
              max={MAX_ORDER_QUANTITY}
              step="1"
              inputMode="numeric"
            />
          </div>
          <div className="text-sm font-mono text-foreground">
            Total value:{" "}
            <span className="text-negative">
              ₹{(quantity * props.ltp).toFixed(2)}
            </span>
          </div>
          <button
            type="submit"
            disabled={loading || quantity <= 0}
            className="w-full px-4 py-3 bg-negative text-white text-sm font-mono border border-negative hover:bg-negative/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
          >
            {loading ? (
              <Loading />
            ) : (
              "SELL"
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
