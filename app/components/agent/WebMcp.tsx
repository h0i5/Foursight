"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * WebMCP: lets an AI agent running in the visitor's browser use Foursight's tools
 * directly. Does nothing in browsers without WebMCP, so ordinary visitors make no
 * extra requests. The market tools are the same read-only ones as the MCP server
 * at /mcp; their descriptions come from the (cached) server card.
 */
type ToolDef = { name: string; description: string; inputSchema: object; annotations?: object };
type ModelContext = {
  registerTool: (tool: ToolDef & { execute: (args: Record<string, unknown>) => Promise<unknown> }, opts?: { signal?: AbortSignal }) => unknown;
};

const PAGES: Record<string, string> = {
  home: "/",
  stocks: "/stocks",
  top_movers: "/stocks#movers",
  sign_up: "/signup",
  log_in: "/login",
  credits: "/credits",
};

const asText = (data: unknown) => ({ content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }] });

async function callServer(name: string, args: Record<string, unknown>) {
  const res = await fetch("/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
  });
  const body = await res.json();
  if (body.error) return { ...asText(body.error.message), isError: true };
  return body.result;
}

export function WebMcp() {
  const router = useRouter();

  useEffect(() => {
    const doc = document as Document & { modelContext?: ModelContext };
    const nav = navigator as Navigator & { modelContext?: ModelContext };
    const mc = doc.modelContext ?? nav.modelContext;
    if (!mc?.registerTool) return;

    const controller = new AbortController();
    const register = (tool: Parameters<ModelContext["registerTool"]>[0]) => {
      try {
        mc.registerTool(tool, { signal: controller.signal });
      } catch {
        // Already registered, or the browser refused it: the site works the same without it.
      }
    };

    register({
      name: "open_page",
      description:
        "Open a Foursight page in this tab: a stock's page by NSE symbol (such as RELIANCE), an index (nifty-50, sensex, nifty-bank, nifty-financial-services, nifty-midcap-select), or one of: " +
        Object.keys(PAGES).join(", ") +
        ".",
      inputSchema: {
        type: "object",
        properties: {
          symbol: { type: "string", description: "NSE symbol of a stock to open." },
          index: { type: "string", description: "Index page slug to open." },
          page: { type: "string", enum: Object.keys(PAGES) },
        },
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true },
      execute: async (args) => {
        const symbol = typeof args.symbol === "string" ? args.symbol.trim().toUpperCase() : "";
        const index = typeof args.index === "string" ? args.index.trim().toLowerCase() : "";
        const page = typeof args.page === "string" ? PAGES[args.page] : undefined;
        const path = symbol
          ? `/stocks/${encodeURIComponent(symbol)}`
          : index
            ? `/indices/${encodeURIComponent(index)}`
            : page;
        if (!path) return { ...asText("Give a symbol, an index or a page."), isError: true };
        router.push(path);
        return asText(`Opened ${path}`);
      },
    });

    fetch("/.well-known/mcp/server-card.json")
      .then((r) => r.json())
      .then((card: { tools?: ToolDef[] }) => {
        if (controller.signal.aborted) return;
        for (const t of card.tools ?? []) {
          register({ ...t, execute: (args) => callServer(t.name, args ?? {}) });
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, [router]);

  return null;
}
