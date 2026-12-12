import Link from "next/link";
import { Avatar } from "./Avatar";
import { Change } from "./Change";
import { price } from "@/app/lib/format";
import { cn } from "@/app/lib/utils";
import { titleCase } from "@/app/lib/text";
import { companyName } from "@/app/lib/names";

/**
 * One stock as a tappable row: logo, symbol and company name, price and change. No box.
 * Every stock list uses it. When the data has no company name, or only repeats the symbol,
 * the name comes from the bundled list of listed companies, so every list reads the same.
 * It carries the shared row highlight (.row-hover in globals.css). `plain` leaves that to a
 * box around it, as the watchlist does so the highlight covers the remove button too.
 */
export function StockRow({
  symbol,
  name,
  ltp,
  change,
  changePct,
  right,
  sub,
  className,
  plain,
  ...rest
}: {
  symbol: string;
  name?: string;
  ltp?: number;
  change?: number;
  changePct?: number;
  right?: React.ReactNode;
  /** Takes the place of the company name line, as written. */
  sub?: React.ReactNode;
  className?: string;
  plain?: boolean;
} & Omit<React.ComponentProps<typeof Link>, "href" | "className" | "children">) {
  const label = name && name !== symbol ? name : companyName(symbol);
  return (
    <Link
      {...rest}
      href={`/stocks/${encodeURIComponent(symbol)}`}
      className={cn("flex items-center gap-3 py-3", !plain && "row-bleed row-hover", className)}
    >
      <Avatar symbol={symbol} name={label} />
      <div className="min-w-0 flex-1">
        <div className="font-semibold truncate">{symbol}</div>
        {sub ? (
          <div className="text-sm text-muted-foreground truncate">{sub}</div>
        ) : (
          label && <div className="text-sm text-muted-foreground truncate">{titleCase(label)}</div>
        )}
      </div>
      {right ?? (
        <div className="text-right shrink-0">
          {ltp != null && <div className="num font-semibold">₹{price(ltp)}</div>}
          {change != null && changePct != null && <Change change={change} changePct={changePct} mode="pct" className="block text-sm" />}
        </div>
      )}
    </Link>
  );
}

export { titleCase } from "@/app/lib/text";
