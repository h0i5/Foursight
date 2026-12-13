import { pageMeta } from "@/app/lib/seo";

export const metadata = pageMeta({
  title: "Email updates",
  description: "Turn Foursight's product update emails off or on.",
  path: "/unsubscribe",
  noindex: true,
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
