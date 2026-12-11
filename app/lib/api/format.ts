/** Display helpers. Indian number grouping and IST times, whatever the viewer's locale. */

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const plain = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** ₹1,23,456.70. Returns "—" for a missing or non-finite value. */
export function formatINR(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value) ? inr.format(value) : "—";
}

/** 1,23,456.70 with no symbol. */
export function formatNumber(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value) ? plain.format(value) : "—";
}

/** +1.25% or -0.40%. */
export function formatPct(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}%`;
}

/** +12.30 or -4.05, for a change in rupees. */
export function formatChange(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return `${value > 0 ? "+" : ""}${plain.format(value)}`;
}

/** Paise (an integer) to rupees. */
export const fromPaise = (paise: number) => paise / 100;

/**
 * Turns a timestamp from any of the API's forms into milliseconds: an ISO
 * string, milliseconds, or seconds (anything below 10^11 is taken as seconds).
 */
export function toMillis(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) ? (value < 1e11 ? value * 1000 : value) : null;
  if (/^\d+$/.test(value)) return toMillis(Number(value));
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

const istDateTime = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
const istTime = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" });

/** 11 Dec 2026, 3:45 pm in India's time zone. */
export function formatIST(value: string | number | null | undefined): string {
  const ms = toMillis(value);
  return ms === null ? "—" : istDateTime.format(ms);
}

/** 3:45 pm in India's time zone. */
export function formatISTTime(value: string | number | null | undefined): string {
  const ms = toMillis(value);
  return ms === null ? "—" : istTime.format(ms);
}

export const MAX_ORDER_QUANTITY = 100_000;

/**
 * A share quantity typed by the user: a whole number from 1 up to the
 * server's limit, or null. Shares can't be bought in fractions.
 */
export function parseQuantity(input: string | number): number | null {
  const text = String(input).trim();
  if (!/^\d+$/.test(text)) return null;
  const n = Number(text);
  return n >= 1 && n <= MAX_ORDER_QUANTITY ? n : null;
}
