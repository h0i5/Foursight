import type { ReactElement } from "react";
import { ImageResponse } from "next/og";
import { CLOSE_MIN, marketOpen, nextOpen } from "@/app/lib/market-hours";
import { ogFonts } from "./fonts";
import { OG_SIZE } from "./theme";

/**
 * How long a card may be cached. Prices move while the market is open, so 15 minutes then;
 * after the close nothing changes until the next open, so cache until then (at most 6 hours).
 * Either way the cache ends when the market opens or closes, so day and night swap on time.
 */
export function cacheSeconds(now = new Date()): number {
  if (marketOpen(now)) {
    const ist = new Date(now.getTime() + 330 * 60_000);
    const minutesToClose = CLOSE_MIN - (ist.getUTCHours() * 60 + ist.getUTCMinutes());
    return Math.max(60, Math.min(900, minutesToClose * 60));
  }
  const toOpen = Math.round((nextOpen(now).getTime() - now.getTime()) / 1000);
  return Math.max(60, Math.min(6 * 3600, toOpen));
}

export async function ogImage(el: ReactElement, maxAge = cacheSeconds()): Promise<ImageResponse> {
  return new ImageResponse(el, {
    ...OG_SIZE,
    fonts: await ogFonts(),
    headers: { "Cache-Control": `public, max-age=${Math.min(maxAge, 300)}, s-maxage=${maxAge}, stale-while-revalidate=60` },
  });
}

const timeFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata",
});

/** "12 Dec, 3:30 PM IST" */
export function asOf(ms: number | null | undefined): string {
  const parts = timeFmt.formatToParts(new Date(ms ?? Date.now()));
  const get = (k: string) => parts.find((p) => p.type === k)?.value ?? "";
  return `${get("day")} ${get("month")}, ${get("hour")}:${get("minute")} ${get("dayPeriod").toUpperCase()} IST`;
}

const inr = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const rupees = (v: number) => "₹" + inr.format(v);
export const points = (v: number) => inr.format(v);
const sign = (v: number) => (v >= 0 ? "+" : "−");
/** "+18.20 (+1.24%)" */
export const changeText = (change: number, pct: number) =>
  `${sign(change)}${inr.format(Math.abs(change))} (${sign(pct)}${Math.abs(pct).toFixed(2)}%)`;
