import { json } from "@/app/lib/agent/http";
import { INSTRUCTIONS, PROTOCOL_VERSIONS, SERVER_INFO } from "@/app/lib/agent/server-info";
import { toolList } from "@/app/lib/agent/tools";
import { absolute } from "@/app/lib/site";

export const dynamic = "force-static";

/** MCP Server Card (SEP-1649): what the MCP server at /mcp offers, before connecting. */
export function GET() {
  return json({
    $schema: "https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json",
    version: "1.0",
    protocolVersion: PROTOCOL_VERSIONS[0],
    serverInfo: SERVER_INFO,
    description: "Read-only Indian stock market data from Foursight: live NSE quotes, price history, company data (key stats, results, filings, shareholding, peers, delivery, insider trades, bulk and block deals), index levels, top movers and stock search.",
    instructions: INSTRUCTIONS,
    iconUrl: absolute("/logo.png"),
    documentationUrl: absolute("/llms.txt"),
    transport: { type: "streamable-http", endpoint: absolute("/mcp") },
    endpoints: [{ type: "streamable-http", url: absolute("/mcp") }],
    capabilities: { tools: { listChanged: false } },
    authentication: { required: false, schemes: [] },
    tools: toolList(),
    resources: [],
    prompts: [],
  });
}
