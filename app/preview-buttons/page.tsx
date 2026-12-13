import { LinkButton } from "@/app/components/ds/Button";
import { AgentsButton } from "@/app/components/landing/AgentsButton";

// Preview only: the landing page's agents button beside Sign up.
export default function Page() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-12 px-6 py-16">
      <div className="flex flex-wrap items-center gap-3">
        <LinkButton href="/signup" size="lg" className="px-7">
          Sign up
        </LinkButton>
        <AgentsButton />
      </div>
    </main>
  );
}
