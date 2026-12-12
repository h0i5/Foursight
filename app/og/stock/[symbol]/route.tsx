import { companyName } from "@/app/lib/names";
import { titleCase } from "@/app/lib/text";
import { initials, tintHue } from "@/app/lib/logo-tile";
import { QuoteCard } from "../../lib/cards";
import { logoDataUrl, stockDay, stockQuote, type OgQuote } from "../../lib/data";
import { asOf, changeText, ogImage, rupees } from "../../lib/render";
import { DARK } from "../../lib/theme";

// Link-preview card for a stock page: logo, today's price and change, and the day's chart.
// A route rather than an opengraph-image file, because the stock page sits in a catch-all segment.
export async function GET(req: Request, { params }: { params: Promise<{ symbol: string }> }) {
  const { symbol: raw } = await params;
  const symbol = decodeURIComponent(raw).toUpperCase().replace(/[^A-Z0-9&_-]/g, "").slice(0, 20);
  const full = companyName(symbol);
  const known = !!full;
  const [quote, day, logo]: [OgQuote | null, { closes: number[]; last: number | null }, string | null] = known
    ? await Promise.all([stockQuote(symbol), stockDay(symbol), logoDataUrl(symbol, new URL(req.url).origin)])
    : [null, { closes: [], last: null }, null];
  const letter = initials(symbol, full);
  return ogImage(
    <QuoteCard
      t={DARK}
      icon={logo ? { kind: "logo", src: logo } : { kind: "letter", letter, hue: tintHue(symbol) }}
      name={known ? titleCase(full) : symbol || "Stock"}
      sub={`${symbol} · NSE`}
      value={quote ? rupees(quote.ltp) : null}
      up={(quote?.change ?? 0) >= 0}
      change={quote ? changeText(quote.change, quote.changePct) : null}
      // The last candle is the last trade; the quote's own time can be the time it was asked for.
      asOf={quote ? asOf(day.last ?? quote.time) : null}
      series={day.closes}
      fallback="See the live chart and practice trading it with virtual money."
    />,
    quote ? undefined : 300,
  );
}
