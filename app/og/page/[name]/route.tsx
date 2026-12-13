import { symbols } from "@/app/components/symbols";
import { marketOpen } from "@/app/lib/market-hours";
import { titleCase } from "@/app/lib/text";
import { HillsCard, type HillsCardProps } from "../../lib/cards";
import { stockDay, topGainers } from "../../lib/data";
import { ogImage } from "../../lib/render";
import { DAY, NIGHT } from "../../lib/theme";

type Copy = Omit<HillsCardProps, "t" | "series">;

/** Groww sends some names in capitals ("SUZLON ENERGY LTD"); keep mixed-case ones as they are. */
const shortName = (n: string) => (n === n.toUpperCase() ? titleCase(n) : n.replace(/\s+(limited|ltd\.?)$/i, ""));

const count = new Intl.NumberFormat("en-IN").format(symbols.length);

/** What each page's card says. Pages not listed here use the home card. */
const PAGES: Record<string, (open: boolean) => Promise<Copy> | Copy> = {
  home: () => ({ title: "Paper trading for Indian stocks", sub: "₹2.5 lakh of practice money, live NSE prices." }),
  stocks: () => ({ big: count, title: "NSE stocks to practice on", sub: "Search any company and trade it with virtual money." }),
  search: () => ({ title: "Search NSE stocks", sub: "Find any company by name or symbol." }),
  // TASA Orbiter has no ₹ sign, so a ₹ figure in a heading stands alone: a fallback font draws
  // the sign, and a space after it would collapse.
  signup: () => ({ big: "₹2,50,000", title: "of practice money, free", sub: "No card and no real money." }),
  login: () => ({ title: "Pick up where you left off", sub: "Log in to your paper trading portfolio." }),
  credits: () => ({ title: "Credits", sub: "The people and open-source projects behind Foursight." }),
  terms: () => ({ title: "Terms of Service", sub: "The rules for using Foursight, a paper trading site with practice money." }),
  privacy: () => ({ title: "Privacy Policy", sub: "What Foursight collects, why, and what you can do about it." }),
  topmovers: async (open) => {
    const top = await topGainers(3);
    const pct = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)}%`;
    return {
      title: open ? "Top gainers today" : "Top gainers, last session",
      sub: top.length
        ? top.map((m) => `${shortName(m.name)} ${pct(m.changePct)}`).join(" · ")
        : "The NSE stocks moving most, by market size.",
    };
  },
};

/** A gentle rise, for when the live line can't be fetched. */
const FALLBACK = Array.from({ length: 60 }, (_, i) => 100 + i * 0.4 + Math.sin(i / 4) * 3 + Math.sin(i / 1.7) * 1.2);

// Link-preview card for every page that isn't a stock or an index: a line about the page over the
// landing page's pixel hills, whose front ridge is today's NIFTYBEES chart (the ETF on the Nifty 50).
export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const open = marketOpen();
  const page = Object.hasOwn(PAGES, name) ? PAGES[name] : PAGES.home;
  const [copy, line] = await Promise.all([page(open), stockDay("NIFTYBEES").then((d) => d.closes)]);
  return ogImage(<HillsCard t={open ? DAY : NIGHT} series={line.length > 10 ? line : FALLBACK} {...copy} />);
}
