import { LegalPage } from "@/app/components/legal/LegalPage";
import { PRIVACY } from "@/app/legal/content";
import { pageMeta } from "@/app/lib/seo";

export const metadata = pageMeta({
  title: "Privacy Policy",
  description: "What Foursight collects, why, and what you can do about it.",
  path: "/privacy",
  image: "/og/page/privacy",
});

export default function Privacy() {
  return <LegalPage doc={PRIVACY} path="/privacy" />;
}
