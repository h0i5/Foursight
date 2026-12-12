/**
 * What a real delivery (CNC) trade on the NSE would pay in taxes and fees, for the order
 * ticket's "on a real trade" estimate. Foursight itself charges none of these.
 *
 * Rates as of December 2026 (sources in docs/research.md):
 * - STT 0.1% of the trade value, on buys and sells
 * - NSE transaction charge 0.00307% (from 1 March 2026)
 * - SEBI turnover fee ₹10 a crore (0.0001%)
 * - Stamp duty 0.015%, buys only
 * - GST 18% on the transaction charge and SEBI fee (brokerage is ₹0 for delivery at most
 *   discount brokers, so none is added)
 * Brokers round some of these per contract note, so this is an estimate to the paisa.
 */
export const RATES = {
  stt: 0.001,
  exchange: 0.0000307,
  sebi: 0.000001,
  stampBuy: 0.00015,
  gst: 0.18,
} as const;

export type Charges = { stt: number; exchange: number; sebi: number; stamp: number; gst: number; total: number };

const r2 = (n: number) => Math.round(n * 100) / 100;

export function deliveryCharges(side: "BUY" | "SELL", value: number): Charges {
  const v = Math.max(0, value);
  const stt = r2(v * RATES.stt);
  const exchange = r2(v * RATES.exchange);
  const sebi = r2(v * RATES.sebi);
  const stamp = side === "BUY" ? r2(v * RATES.stampBuy) : 0;
  const gst = r2((exchange + sebi) * RATES.gst);
  return { stt, exchange, sebi, stamp, gst, total: r2(stt + exchange + sebi + stamp + gst) };
}
