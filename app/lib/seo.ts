import type { Metadata } from "next";
import { DESCRIPTION, SITE_NAME, absolute } from "./site";

/** The link-preview card for the home page, which pages without their own card also use. */
export const HOME_CARD = "/og/page/home";

/**
 * Metadata for one page. Next merges metadata shallowly, so a page that sets
 * openGraph replaces the layout's whole openGraph object: this fills the
 * shared fields back in, and sets the canonical address.
 */
/** Public pages that agents can also read as Markdown (see next.config.mjs and app/md). */
const MD_PATH = /^\/(stocks(\/[^/]+)?|indices\/[^/]+|topmovers|credits|signup|login)?$/;
export const markdownAlternate = (path: string) =>
  MD_PATH.test(path) ? { "text/markdown": path === "/" ? "/index.md" : `${path}.md` } : undefined;

export function pageMeta({
  title,
  description = DESCRIPTION,
  path,
  image,
  noindex = false,
}: {
  title: string;
  description?: string;
  /** Path on the site, starting with "/". Becomes the canonical URL. */
  path: string;
  /** Path of the link-preview card, from app/og. Defaults to the home page's card. */
  image?: string;
  noindex?: boolean;
}): Metadata {
  const images = [{ url: image ?? HOME_CARD, width: 1200, height: 630, alt: title }];
  return {
    title,
    description,
    alternates: { canonical: path, ...(noindex ? {} : { types: markdownAlternate(path) }) },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_IN",
      url: path,
      title: `${title} · ${SITE_NAME}`,
      description,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} · ${SITE_NAME}`,
      description,
      images,
    },
    ...(noindex && { robots: { index: false, follow: false } }),
  };
}

/** Pages behind a sign-in. They carry no value in search and must not be indexed. */
export function privateMeta(title: string): Metadata {
  return { title, robots: { index: false, follow: false } };
}

/** Breadcrumb trail as schema.org JSON-LD. Items are [name, path]. */
export function breadcrumbs(items: [string, string][]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, path], i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item: absolute(path),
    })),
  };
}
