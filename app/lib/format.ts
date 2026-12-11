/** Number formatting for Indian markets: ₹1,23,456.78, L and Cr for large values. */

const inr2 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inr0 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export const price = (n: number | null | undefined) =>
  n == null || !Number.isFinite(n) ? "–" : inr2.format(n);

export const rupees = (n: number | null | undefined) =>
  n == null || !Number.isFinite(n) ? "–" : (n < 0 ? "−₹" : "₹") + inr2.format(Math.abs(n));

/** +₹1,234.50 or −₹1,234.50 */
export const signedRupees = (n: number) => (n >= 0 ? "+₹" : "−₹") + inr2.format(Math.abs(n));

/** +1.23% or −1.23% */
export const pct = (n: number) => (n >= 0 ? "+" : "−") + Math.abs(n).toFixed(2) + "%";

export const signed = (n: number) => (n >= 0 ? "+" : "−") + inr2.format(Math.abs(n));

/** 1.24 Cr, 3.5 L, 12,400 */
export function compact(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "–";
  const a = Math.abs(n);
  if (a >= 1e7) return (n / 1e7).toFixed(2) + " Cr";
  if (a >= 1e5) return (n / 1e5).toFixed(2) + " L";
  return inr0.format(n);
}

/** Market cap given in crores: ₹19.1L Cr, ₹8,420 Cr */
export function croreCap(cr: number | null | undefined): string {
  if (cr == null || !Number.isFinite(cr)) return "–";
  if (cr >= 1e5) return "₹" + (cr / 1e5).toFixed(1) + "L Cr";
  return "₹" + inr0.format(cr) + " Cr";
}

export const tone = (n: number) => (n >= 0 ? "text-positive" : "text-negative");
