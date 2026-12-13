import { logoUrl } from "@/app/lib/site";

/**
 * Old logo address, /logo/RELIANCE, kept for links that still point here. Logos now live in the
 * assets bucket, so this only redirects there.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ symbol: string }> }) {
  const { symbol: raw } = await params;
  const symbol = decodeURIComponent(raw).toUpperCase().slice(0, 20);
  return new Response(null, {
    status: 308,
    headers: { Location: logoUrl(symbol), "Cache-Control": "public, max-age=86400, s-maxage=86400" },
  });
}
