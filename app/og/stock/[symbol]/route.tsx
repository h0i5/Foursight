import { ImageResponse } from "next/og";
import { OgCard } from "@/app/components/OgCard";
import { titleCase } from "@/app/components/ds/StockRow";
import { companyName } from "@/app/lib/names";

// Link-preview card for a stock page. A route rather than an opengraph-image
// file, because the stock page sits in a catch-all segment.
export async function GET(_req: Request, { params }: { params: Promise<{ symbol: string }> }) {
  const { symbol: raw } = await params;
  const symbol = decodeURIComponent(raw).toUpperCase().slice(0, 20);
  const name = companyName(symbol);
  return new ImageResponse(
    <OgCard
      eyebrow={`NSE: ${name ? symbol : "Stock"}`}
      title={name ? titleCase(name) : symbol}
      subtitle="Practice trading it with virtual money on Foursight."
    />,
    {
      width: 1200,
      height: 630,
      headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800" },
    },
  );
}
