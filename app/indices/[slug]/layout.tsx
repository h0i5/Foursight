import type { Metadata } from "next";
import { JsonLd } from "@/app/components/JsonLd";
import { INDICES, indexBySlug } from "@/app/lib/indices";
import { breadcrumbs, pageMeta } from "@/app/lib/seo";

type Params = Promise<{ slug: string }>;

export function generateStaticParams() {
  return INDICES.map((i) => ({ slug: i.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const info = indexBySlug(decodeURIComponent(slug));
  const path = `/indices/${encodeURIComponent(slug)}`;
  if (!info) return pageMeta({ title: "Index not found", path, noindex: true });
  return pageMeta({
    title: `${info.name} today: live level and chart`,
    description: `Live ${info.full} level, day change and chart for today, the past week, month and year, on Foursight.`,
    path: `/indices/${info.slug}`,
    image: `/og/index/${info.slug}`,
  });
}

export default async function IndexLayout({ children, params }: { children: React.ReactNode; params: Params }) {
  const { slug } = await params;
  const info = indexBySlug(decodeURIComponent(slug));
  return (
    <>
      {info && (
        <JsonLd
          data={breadcrumbs([
            ["Foursight", "/"],
            ["Stocks", "/stocks"],
            [info.name, `/indices/${info.slug}`],
          ])}
        />
      )}
      {children}
    </>
  );
}
