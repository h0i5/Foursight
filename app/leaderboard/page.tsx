import { notFound } from "next/navigation";
import { Page } from "@/app/components/ds/Section";
import { LEADERBOARD } from "@/app/lib/features";
import { pageMeta } from "@/app/lib/seo";
import { Board } from "./Board";

export const metadata = pageMeta({
  title: "Leaderboard",
  description: "This week's and this month's best returns on Foursight, the paper trading site for Indian stocks.",
  path: "/leaderboard",
  image: "/og/agents/leaderboard",
  noindex: !LEADERBOARD,
});

export default function Leaderboard() {
  // Soft-dropped for now: see app/lib/features.ts.
  if (!LEADERBOARD) notFound();
  return (
    <Page className="max-w-2xl">
      <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight">Leaderboard</h1>
      <p className="mt-2 text-muted-foreground">
        Return since the week or month began.
      </p>
      <Board />
    </Page>
  );
}
