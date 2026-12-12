import type { Metadata } from "next";
import { JsonLd } from "@/app/components/JsonLd";
import { TestShift } from "./parts/TestShift";
import { titleCase } from "@/app/lib/text";
import { companyName, retiredSymbol } from "@/app/lib/names";
import { breadcrumbs, pageMeta } from "@/app/lib/seo";

type Params = Promise<{ symbol: string | string[] }>;

async function stockOf(params: Params) {
  const p = await params;
  const raw = Array.isArray(p.symbol) ? p.symbol[0] : p.symbol;
  const symbol = decodeURIComponent(raw ?? "").toUpperCase();
  // A delisted or renamed symbol keeps its name for old holdings, but isn't a page to index.
  const full = retiredSymbol(symbol) ? "" : companyName(symbol);
  return { symbol, full, name: full ? titleCase(full) : symbol };
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { symbol, full, name } = await stockOf(params);
  const path = `/stocks/${encodeURIComponent(symbol)}`;
  if (!full) {
    // Not in our list: keep the page usable but out of search results.
    return pageMeta({ title: symbol, path, noindex: true });
  }
  return pageMeta({
    title: `${name} (${symbol}): live price and paper trading`,
    description: `Live NSE price and chart for ${name} (${symbol}). Practice buying and selling ${symbol} with virtual money on Foursight, free and with no real money at risk.`,
    path,
    image: `/og/stock/${encodeURIComponent(symbol)}`,
  });
}

export default async function StockLayout({ children, params }: { children: React.ReactNode; params: Params }) {
  const { symbol, full, name } = await stockOf(params);
  return (
    <>
      {full && (
        <>
          <JsonLd
            data={breadcrumbs([
              ["Foursight", "/"],
              ["Stocks", "/stocks"],
              [name, `/stocks/${encodeURIComponent(symbol)}`],
            ])}
          />
          {/* Which company the page is about, so search engines and AI assistants match it to the ticker. */}
          <JsonLd data={{ "@context": "https://schema.org", "@type": "Corporation", name, legalName: full, tickerSymbol: `NSE: ${symbol}` }} />
        </>
      )}
      <TestShift />
      {children}
    </>
  );
}
