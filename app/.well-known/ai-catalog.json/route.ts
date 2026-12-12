import { SEARCH_INSTRUCTIONS } from "@/app/lib/agent/content";
import { json } from "@/app/lib/agent/http";
import { SITE_NAME, absolute } from "@/app/lib/site";

export const dynamic = "force-static";

const HOST = new URL(absolute("/")).hostname;
const id = (ns: string, name: string) => `urn:air:${HOST}:${ns}:${name}`;

/** Agentic Resource Discovery manifest: everything an agent can use on Foursight, in one place. */
export function GET() {
  return json({
    specVersion: "1.0",
    host: { displayName: SITE_NAME, identifier: `did:web:${HOST}`, url: absolute("/") },
    entries: [
      {
        identifier: id("mcp", "market-data"),
        displayName: "Foursight market data (MCP)",
        description: "Read-only NSE quotes, price history, index levels, top movers and stock search.",
        type: "application/mcp-server-card+json",
        url: absolute("/.well-known/mcp/server-card.json"),
        representativeQueries: [
          "What is Reliance Industries' share price today?",
          "How is the Nifty 50 doing right now?",
          "Top NSE gainers today",
          "Show TCS's price over the past year",
        ],
      },
      {
        identifier: id("search", "stocks"),
        displayName: "Foursight stock search",
        description: SEARCH_INSTRUCTIONS,
        type: "text/markdown",
        url: absolute("/.well-known/search?q={query}"),
        representativeQueries: ["NSE symbol for Tata Motors", "Find HDFC Bank on the NSE", "Which Adani stocks are listed?"],
      },
      {
        identifier: id("skill", "foursight"),
        displayName: "Foursight agent skill",
        description: "How to look up Indian stock prices and where to practise trading with virtual money.",
        type: "text/markdown",
        url: absolute("/.well-known/agent-skills/foursight/SKILL.md"),
        representativeQueries: ["Where can I practise trading Indian stocks for free?", "Free paper trading app for NSE"],
      },
      {
        identifier: id("docs", "llms"),
        displayName: "About Foursight (llms.txt)",
        description: "What Foursight is, its pages and how agents can use it.",
        type: "text/markdown",
        url: absolute("/llms.txt"),
        representativeQueries: ["What is Foursight?", "Is Foursight free?"],
      },
    ],
  });
}
