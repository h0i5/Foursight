import { AGENT_PROMPT } from "@/app/lib/agent/connect";
import { AgentsCard, ConnectCard, LeaderboardCard } from "../../lib/agents";
import { topLeaders } from "../../lib/data";
import { patternFor } from "../../lib/patterns";
import { cacheSeconds, ogImage } from "../../lib/render";
import { DAY } from "../../lib/theme";

/** The /agents and /connect cards don't change between deploys; a day's cache is plenty. */
const DAY_SECONDS = 24 * 3600;

// Link-preview cards for the agent pages, drawn to look like the pages: /agents, /connect and
// /leaderboard. Any other name gets the /agents card.
export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const t = DAY;
  if (name === "connect") return ogImage(<ConnectCard t={t} />, DAY_SECONDS);
  if (name === "leaderboard") {
    const { span, rows } = await topLeaders();
    return ogImage(
      <LeaderboardCard t={t} span={span} rows={rows.map((r) => ({ ...r, pattern: r.pattern ?? patternFor(r.handle) }))} />,
      cacheSeconds(),
    );
  }
  return ogImage(<AgentsCard t={t} firstLine={AGENT_PROMPT.split("\n")[0]} />, DAY_SECONDS);
}
