import { LinkButton } from "@/app/components/ds/Button";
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
          <LinkButton href="/">Go home</LinkButton>
          <LinkButton href="/stocks" variant="secondary">
            Explore stocks
          </LinkButton>
        </>
      }
    />
  );
}
