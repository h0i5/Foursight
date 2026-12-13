import { LinkButton } from "@/app/components/ds/Button";
import { AgentsButton, type AgentsButtonStyle } from "@/app/components/landing/AgentsButton";

// Preview only: the three looks for the landing page's agents button, beside Sign up.
const LOOKS: [AgentsButtonStyle, string][] = [
  ["line", "1. Moving line on the border"],
  ["logos", "2. Plain outline with app logos"],
  ["shimmer", "3. Light passing over the words"],
  ["logos-short", "2a. Logos, shorter words, New in front"],
  ["logos-corner", "2b. Logos, shorter words, New on the corner"],
];

export default function Page() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-12 px-6 py-16">
      {LOOKS.map(([look, label]) => (
        <section key={look} className="flex flex-col gap-4">
          <p className="text-[13px] font-semibold text-muted-foreground">{label}</p>
          <div className="flex flex-wrap items-center gap-3">
            <LinkButton href="/signup" size="lg" className="px-7">
              Sign up
            </LinkButton>
            <AgentsButton look={look} />
          </div>
        </section>
      ))}
    </main>
  );
}
