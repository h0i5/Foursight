import { Page } from "@/app/components/ds/Section";
import { SearchPage } from "@/app/components/search/Search";
import { pageMeta } from "@/app/lib/seo";

export const metadata = pageMeta({
  title: "Search NSE stocks",
  description: "Find any NSE-listed stock by company name or symbol and practice trading it with virtual money on Foursight.",
  path: "/search",
  image: "/og/page/search",
  noindex: true,
});

/** /search opened directly, or reloaded: the same search as a full page. */
export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return (
    <Page>
      <SearchPage initial={typeof q === "string" ? q : ""} />
    </Page>
  );
}
