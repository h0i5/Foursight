import Link from "next/link";
import { Avatar } from "./Avatar";
import { Change } from "./Change";
import { price } from "@/app/lib/format";
import { cn } from "@/app/lib/utils";

/** One stock as a tappable row: icon, symbol and name, price and change. No box. */
export function StockRow({
  symbol,
  name,
  logoUrl,
  ltp,
  change,
  changePct,
  right,
  className,
}: {
  symbol: string;
  name?: string;
  logoUrl?: string;
  ltp?: number;
  change?: number;
  changePct?: number;
  right?: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={`/stocks/${encodeURIComponent(symbol)}`}
      className={cn("flex items-center gap-3 py-3 -mx-3 px-3 rounded-full hover:bg-muted/70 transition-colors", className)}
    >
      <Avatar symbol={symbol} logoUrl={logoUrl} />
      <div className="min-w-0 flex-1">
        <div className="font-semibold truncate">{symbol}</div>
        {name && <div className="text-sm text-muted-foreground truncate">{titleCase(name)}</div>}
      </div>
      {right ?? (
        <div className="text-right shrink-0">
          {ltp != null && <div className="num font-semibold">₹{price(ltp)}</div>}
          {change != null && changePct != null && <Change change={change} changePct={changePct} mode="pct" className="text-sm" />}
        </div>
      )}
    </Link>
  );
}

/** "RELIANCE INDUSTRIES LIMITED" → "Reliance Industries" */
export function titleCase(s: string) {
  return s
    .replace(/\b(limited|ltd\.?)$/i, "")
    .trim()
    .toLowerCase()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase())
    .replace(/\b(Ltd|Llp|Ii|Iii)\b/g, (m) => m.toUpperCase());
}
