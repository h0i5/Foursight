import { Page, PageTitle } from "@/app/components/ds/Section";
import { pageMeta } from "@/app/lib/seo";

export const metadata = pageMeta({
  title: "Credits",
  description: "The people and open-source projects behind Foursight.",
  path: "/credits",
  image: "/og/page/credits",
});

const link = "underline underline-offset-4 decoration-border hover:decoration-foreground";

export default function Credits() {
  return (
    <Page className="max-w-2xl">
      <PageTitle>Credits</PageTitle>
      <div className="space-y-4 text-[15px] leading-relaxed text-muted-foreground">
        <p>
          Foursight is built by{" "}
          <a href="https://harshiyer.in" target="_blank" rel="noopener noreferrer" className={`${link} text-foreground`}>
            h0i5
          </a>
          . The code is open source on{" "}
          <a href="https://github.com/h0i5/foursight" target="_blank" rel="noopener noreferrer" className={`${link} text-foreground`}>
            GitHub
          </a>
          .
        </p>
        <p>
          Charts by{" "}
          <a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer" className={`${link} text-foreground`}>
            TradingView
          </a>{" "}
          Lightweight Charts™, used under the Apache 2.0 licence.
        </p>
        <p>Prices come from NSE market data. Foursight is for practice only and uses virtual money.</p>
      </div>
    </Page>
  );
}
