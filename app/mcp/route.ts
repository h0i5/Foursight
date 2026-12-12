import { CORS, preflight } from "@/app/lib/agent/http";
import { MarketError } from "@/app/lib/agent/market";
import { INSTRUCTIONS, PROTOCOL_VERSIONS, SERVER_INFO } from "@/app/lib/agent/server-info";
import { TOOLS, toolList } from "@/app/lib/agent/tools";

/**
 * Foursight's MCP server: Streamable HTTP, stateless, JSON responses, no sign-in.
 * Every tool only reads public market data. See app/lib/agent/tools.ts.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 15;

type Rpc = { jsonrpc?: string; id?: string | number | null; method?: unknown; params?: any };

const ok = (id: Rpc["id"], result: unknown) => ({ jsonrpc: "2.0", id: id ?? null, result });
const fail = (id: Rpc["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

async function handle(msg: Rpc): Promise<object | null> {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return fail(msg?.id, -32600, "Invalid request");
  }
  const isNotification = msg.id === undefined;
  const { method, params } = msg;
  if (method.startsWith("notifications/")) return null;

  let reply: object;
  switch (method) {
    case "initialize": {
      const asked = typeof params?.protocolVersion === "string" ? params.protocolVersion : "";
      reply = ok(msg.id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      });
      break;
    }
    case "ping":
      reply = ok(msg.id, {});
      break;
    case "tools/list":
      reply = ok(msg.id, { tools: toolList() });
      break;
    case "tools/call": {
      const tool = TOOLS.find((t) => t.name === params?.name);
      if (!tool) {
        reply = fail(msg.id, -32602, `Unknown tool: ${String(params?.name)}`);
        break;
      }
      try {
        const data = await tool.run(params?.arguments ?? {});
        reply = ok(msg.id, {
          content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
          structuredContent: data,
          isError: false,
        });
      } catch (err) {
        const message = err instanceof MarketError ? err.message : "Something went wrong reading market data. Try again in a minute.";
        reply = ok(msg.id, { content: [{ type: "text", text: message }], isError: true });
      }
      break;
    }
    case "resources/list":
      reply = ok(msg.id, { resources: [] });
      break;
    case "prompts/list":
      reply = ok(msg.id, { prompts: [] });
      break;
    default:
      reply = fail(msg.id, -32601, `Method not found: ${method}`);
  }
  return isNotification ? null : reply;
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json(fail(null, -32700, "Parse error"), { status: 400, headers: CORS });
  }
  const batch = Array.isArray(body);
  const msgs = (batch ? body : [body]) as Rpc[];
  if (msgs.length === 0 || msgs.length > 20) {
    return Response.json(fail(null, -32600, "Send 1 to 20 messages"), { status: 400, headers: CORS });
  }
  const replies = (await Promise.all(msgs.map(handle))).filter((r): r is object => r !== null);
  // Only notifications: nothing to answer.
  if (replies.length === 0) return new Response(null, { status: 202, headers: CORS });
  return Response.json(batch ? replies : replies[0], {
    headers: { ...CORS, "Cache-Control": "no-store" },
  });
}

// Stateless: there's no server-to-client stream to open and no session to end.
export function GET() {
  return new Response(
    JSON.stringify({ message: "Foursight MCP server. POST JSON-RPC messages here (Streamable HTTP).", card: "/.well-known/mcp/server-card.json" }),
    { status: 405, headers: { ...CORS, Allow: "POST, OPTIONS", "Content-Type": "application/json" } },
  );
}
export function DELETE() {
  return new Response(null, { status: 405, headers: { ...CORS, Allow: "POST, OPTIONS" } });
}
export const OPTIONS = preflight;
