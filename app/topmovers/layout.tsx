import { pageMeta } from "@/app/lib/seo";

export const metadata = pageMeta({
  title: "Top gainers and losers on the NSE today",
  description: "Today's biggest NSE gainers and losers, updated through market hours. Practice trading any of them with virtual money on Foursight.",
  path: "/topmovers",
  image: "/og/page/topmovers",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
