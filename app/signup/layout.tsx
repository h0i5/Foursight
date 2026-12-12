import { pageMeta } from "@/app/lib/seo";

export const metadata = pageMeta({
  title: "Create a free paper trading account",
  description: "Sign up for Foursight and get ₹2.5 lakh of virtual money to practice trading NSE stocks. Free, with no card and no real money.",
  path: "/signup",
  image: "/og/page/signup",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
