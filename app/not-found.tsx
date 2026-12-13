import { LinkButton } from "@/app/components/ds/Button";
import { HomeButton } from "@/app/components/ds/HomeLink";
import { StatusScreen } from "@/app/components/ds/StatusScreen";

export const metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <StatusScreen
      eyebrow="404"
      title="There's no page here"
      body="The link may be old, or the address has a typo."
      actions={
        <>
          <HomeButton>Go home</HomeButton>
          <LinkButton href="/stocks" variant="secondary">
            Explore stocks
          </LinkButton>
        </>
      }
    />
  );
}
