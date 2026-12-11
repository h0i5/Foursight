import { ImageResponse } from "next/og";
import { OgCard } from "./components/OgCard";
import { SITE_NAME, TAGLINE } from "./lib/site";

export const alt = `${SITE_NAME}: ${TAGLINE}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <OgCard title={TAGLINE} subtitle="Practice money, live NSE prices. Free and open source." />,
    size,
  );
}
