import { privateMeta } from "@/app/lib/seo";

// Signed-in page: kept out of search results.
export const metadata = privateMeta("Portfolio");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
