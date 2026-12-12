import type { Metadata } from "next";
import Landing from "./Landing";
import { JsonLd } from "./components/JsonLd";
import { FAQ } from "./lib/faq";
import { ALT_NAMES, AUTHOR_URL, DESCRIPTION, GITHUB_URL, SITE_NAME, SITE_URL, TAGLINE, absolute } from "./lib/site";

const TITLE = `${SITE_NAME}: ${TAGLINE}`;

export const metadata: Metadata = {
  // Absolute, so the home page title isn't run through the "%s · Foursight" template.
  title: { absolute: TITLE },
  alternates: { canonical: "/", types: { "text/markdown": "/index.md" } },
};

// Brand markup for Google: the site name (WebSite), the logo (Organization) and
// what the app is (WebApplication). Google reads WebSite only from the home page.
const graph = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      alternateName: ALT_NAMES,
      url: `${SITE_URL}/`,
      description: DESCRIPTION,
      inLanguage: "en-IN",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      alternateName: ALT_NAMES,
      url: `${SITE_URL}/`,
      logo: {
        "@type": "ImageObject",
        url: absolute("/logo.png"),
        width: 512,
        height: 512,
      },
      founder: { "@type": "Person", name: "h0i5", url: AUTHOR_URL },
      sameAs: [GITHUB_URL],
    },
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}/#app`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      description: DESCRIPTION,
      applicationCategory: "FinanceApplication",
      operatingSystem: "Any (web browser)",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
      publisher: { "@id": `${SITE_URL}/#organization` },
      image: absolute("/logo.png"),
    },
    {
      // The same questions and answers the landing page shows.
      "@type": "FAQPage",
      "@id": `${SITE_URL}/#faq`,
      mainEntity: FAQ.map(([q, a]) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    },
  ],
};

export default function Home() {
  return (
    <>
      <JsonLd data={graph} />
      <Landing />
    </>
  );
}
