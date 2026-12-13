import { LegalPage } from "@/app/components/legal/LegalPage";
import { TERMS } from "@/app/legal/content";
import { pageMeta } from "@/app/lib/seo";

export const metadata = pageMeta({
  title: "Terms of Service",
  description: "The rules for using Foursight, a paper trading site with practice money.",
  path: "/terms",
  image: "/og/page/terms",
});

export default function Terms() {
  return <LegalPage doc={TERMS} path="/terms" />;
}
