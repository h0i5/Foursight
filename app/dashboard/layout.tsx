import { privateMeta } from "@/app/lib/seo";

// Signed-in page: kept out of search results.
export const metadata = privateMeta("Home");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
