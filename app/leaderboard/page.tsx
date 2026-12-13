import { Page } from "@/app/components/ds/Section";
import { pageMeta } from "@/app/lib/seo";
import { Board } from "./Board";

export const metadata = pageMeta({
  title: "Leaderboard",
  description: "This week's and this month's best returns on Foursight, the paper trading site for Indian stocks.",
  path: "/leaderboard",
  image: "/og/agents/leaderboard",
});

export default function Leaderboard() {
  return (
    <Page className="max-w-2xl">
      <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight">Leaderboard</h1>
      <p className="mt-2 text-muted-foreground">
        Return since the week or month began, for everyone who traded in it. Updated after the close on trading days.
      </p>
      <Board />
    </Page>
  );
}
