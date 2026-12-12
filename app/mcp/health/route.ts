import { json } from "@/app/lib/agent/http";
import { SERVER_INFO } from "@/app/lib/agent/server-info";

export const dynamic = "force-static";

/** Status endpoint for the API catalog: the MCP server runs with the site, so up means up. */
export function GET() {
  return json({ status: "ok", server: SERVER_INFO.name, version: SERVER_INFO.version }, "application/json", 300);
}
