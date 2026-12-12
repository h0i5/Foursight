import { pageMeta } from "@/app/lib/seo";

export const metadata = pageMeta({
  title: "Log in",
  description: "Log in to Foursight to pick up your paper trading portfolio.",
  path: "/login",
  image: "/og/page/login",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
