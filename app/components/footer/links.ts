/** Everything the footer links to, in one place, so the desktop and phone footers never drift. */
import { LEADERBOARD } from "@/app/lib/features";

export type FooterLink = { label: string; href: string; external?: boolean };
export type FooterColumn = { title: string; links: FooterLink[] };

export const GITHUB = "https://github.com/h0i5/foursight";
export const ME = "https://harshiyer.in";

export const COLUMNS: FooterColumn[] = [
  {
    title: "Markets",
    links: [
      { label: "Explore", href: "/stocks" },
      { label: "Top movers", href: "/topmovers" },
      { label: "Nifty 50", href: "/indices/nifty-50" },
      ...(LEADERBOARD ? [{ label: "Leaderboard", href: "/leaderboard" }] : []),
    ],
  },
  {
    title: "Agents",
    links: [
      { label: "For agents", href: "/agents" },
      { label: "llms.txt", href: "/llms.txt", external: true },
      { label: "Full docs", href: "/llms-full.txt", external: true },
    ],
  },
  {
    title: "Open source",
    links: [
      { label: "GitHub", href: GITHUB, external: true },
      { label: "Report a bug", href: `${GITHUB}/issues`, external: true },
      { label: "Credits", href: "/credits" },
    ],
  },
];

/** The legal pages, shown on the footer's bottom line and in Settings on phones. */
export const LEGAL: FooterLink[] = [
  { label: "Terms", href: "/terms" },
  { label: "Privacy", href: "/privacy" },
];

export const TAGLINE = "Paper trading on live NSE prices.";
export const DISCLAIMER = "Practice money only. Not investment advice.";
