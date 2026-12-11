import { SearchOverlay } from "@/app/components/search/Search";

/** Search opened from a page in the app: it shows over that page. */
export default async function SearchModal({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return <SearchOverlay initial={typeof q === "string" ? q : ""} />;
}
