import { privateMeta } from "@/app/lib/seo";
import { TestFlash } from "./TestFlash";

// Signed-in page: kept out of search results.
export const metadata = privateMeta("Settings");

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TestFlash />
      {children}
    </>
  );
}
