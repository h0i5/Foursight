import { pageMeta } from "@/app/lib/seo";

export const metadata = pageMeta({
  title: "Explore NSE stocks",
  description: "Search over 3,000 NSE-listed companies by name or symbol and practice trading any of them with virtual money on Foursight.",
  path: "/stocks",
  image: "/og/page/stocks",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
