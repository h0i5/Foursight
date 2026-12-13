"use client";
import { PageTabs } from "@/app/components/ds/PageTabs";

export function Tabs() {
  return (
    <PageTabs
      label="About RELIANCE"
      options={[
        { value: "overview", label: "Overview" },
        { value: "filings", label: "Filings" },
        { value: "shareholding", label: "Shareholding" },
      ]}
      value="shareholding"
      onChange={() => {}}
    />
  );
}
