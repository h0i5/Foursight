import { pageMeta } from "@/app/lib/seo";

export const metadata = pageMeta({
  title: "Connect an app",
  description: "Allow an app to use your Foursight account.",
  path: "/connect",
  image: "/og/agents/connect",
  noindex: true,
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
