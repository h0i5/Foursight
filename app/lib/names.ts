import { symbols } from "@/app/components/symbols";
import { retired } from "@/app/components/retired-symbols";

let index: Map<string, string> | null = null;

/**
 * Company name for an NSE symbol, from the bundled list. A symbol that has since been delisted
 * or renamed keeps its last name, so holdings and watchlists that still hold it read properly.
 */
export function companyName(symbol: string): string {
  if (!index) index = new Map(symbols.map((s: any) => [s.Scrip, s["Company Name"]]));
  const s = decodeURIComponent(symbol);
  return index.get(s) ?? retired[s]?.name ?? "";
}

/** For a symbol no longer listed: the symbol it trades as now (if renamed), or null if delisted. */
export function retiredSymbol(symbol: string): { now: string | null } | undefined {
  const r = retired[decodeURIComponent(symbol)];
  return r && { now: r.now ?? null };
}
