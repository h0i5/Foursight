import { symbols } from "@/app/components/symbols";

let index: Map<string, string> | null = null;

/** Company name for an NSE symbol, from the bundled list. */
export function companyName(symbol: string): string {
  if (!index) index = new Map(symbols.map((s: any) => [s.Scrip, s["Company Name"]]));
  return index.get(decodeURIComponent(symbol)) ?? "";
}
