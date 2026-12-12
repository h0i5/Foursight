"use client";
import { useEffect, useState } from "react";
import { marketStatus, type MarketStatus } from "@/app/lib/market-hours";

/**
 * NSE open or closed, checked again every minute. Null until mounted, so the server
 * render and the first client render agree.
 */
export function useMarketStatus(): MarketStatus | null {
  const [status, setStatus] = useState<MarketStatus | null>(null);
  useEffect(() => {
    const tick = () => setStatus(marketStatus());
    tick();
    const t = setInterval(tick, 60_000);
    return () => clearInterval(t);
  }, []);
  return status;
}
