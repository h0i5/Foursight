import { SEARCH_INSTRUCTIONS, SEARCH_URL, markdownPath } from "@/app/lib/agent/content";
import { CORS, markdown } from "@/app/lib/agent/http";
import { searchListings } from "@/app/lib/agent/market";
import { absolute } from "@/app/lib/site";

/** Search for Agents: Foursight's stocks and indices, as Markdown. Runs on the bundled list only. */
export function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 60);
  const lines = [
    "---",
    "agent:",
    `  endpoint: ${JSON.stringify(SEARCH_URL)}`,
    "  method: GET",
    `  instructions: ${JSON.stringify(SEARCH_INSTRUCTIONS)}`,
    `  documentation: ${JSON.stringify(absolute("/llms.txt"))}`,
    "---",
    "",
    `# Search results for: ${q || "(empty)"}`,
    "",
  ];
  if (!q) {
    lines.push(`Add a query, such as ${absolute("/.well-known/search?q=infosys")}.`, "");
  } else {
    const hits = searchListings(q, 20, absolute(""));
    if (!hits.length) lines.push("No NSE stock or index on Foursight matches that.", "");
    for (const h of hits) {
      const path = new URL(h.url).pathname;
      lines.push(
        h.kind === "stock"
          ? `- [${h.name}](${h.url}) (NSE: ${h.symbol}). Markdown: ${absolute(markdownPath(path))}`
          : `- [${h.name}](${h.url}) (index). Markdown: ${absolute(markdownPath(path))}`,
      );
    }
    lines.push("");
  }
  const res = markdown(lines.join("\n"), { maxAge: 3600 });
  res.headers.set("Accept-Query", "text/plain");
  return res;
}

export const OPTIONS = () =>
  new Response(null, { status: 204, headers: { ...CORS, "Accept-Query": "text/plain" } });
