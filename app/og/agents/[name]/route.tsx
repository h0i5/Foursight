import { AGENT_PROMPT } from "@/app/lib/agent/connect";
import { AgentsCard, ConnectCard, LeaderboardCard } from "../../lib/agents";
import { ogImage } from "../../lib/render";
import { DAY } from "../../lib/theme";
import { LEADERBOARD } from "@/app/lib/features";

/** None of these cards show live figures, so a day's cache is plenty. */
const DAY_SECONDS = 24 * 3600;

// Link-preview cards for the agent pages, drawn to look like the pages, in the site's light
// colours: /agents, /connect and /leaderboard. Any other name gets the /agents card.
export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const card =
    name === "connect" ? <ConnectCard t={DAY} />
    : name === "leaderboard" && LEADERBOARD ? <LeaderboardCard t={DAY} />
    : <AgentsCard t={DAY} firstLine={AGENT_PROMPT.split("\n")[0]} />;
  return ogImage(card, DAY_SECONDS);
}
