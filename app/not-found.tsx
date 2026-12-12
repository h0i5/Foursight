import { Page } from "@/app/components/ds/Section";
import { LinkButton } from "@/app/components/ds/Button";

export const metadata = { title: "Page not found", robots: { index: false } };

/** In the site's own look, so it follows the light or dark theme like every other page. */
export default function NotFound() {
  return (
    <Page className="max-w-xl text-center py-24">
      <p className="text-muted-foreground num">404</p>
      <h1 className="font-display text-3xl font-semibold tracking-tight mt-2">There&apos;s no page here</h1>
      <p className="text-muted-foreground mt-3">The link may be old, or the address has a typo.</p>
      <div className="mt-8 flex justify-center gap-3">
        <LinkButton href="/">Go home</LinkButton>
        <LinkButton href="/stocks" variant="secondary">
          Explore stocks
        </LinkButton>
      </div>
    </Page>
  );
}
