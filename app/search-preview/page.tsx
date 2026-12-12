"use client";
import { SearchOverlay } from "@/app/components/search/Search";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function Inner() {
  const q = useSearchParams().get("q") ?? "adanigre";
  return <SearchOverlay initial={q} onHidden={() => {}} />;
}
export default function Page() {
  return (
    <Suspense>
      <Inner />
    </Suspense>
  );
}
