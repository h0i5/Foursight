import { absolute } from "@/app/lib/site";
import { text } from "@/app/lib/agent/http";

export const dynamic = "force-static";

// Signed-in pages are kept out with a noindex tag on each page, not here:
// Google has to be able to fetch a page to see that tag.
const RULES = ["Allow: /", "Disallow: /auth/", "Disallow: /logout", "Disallow: /unsubscribe"];

// Content Signals (contentsignals.org): search engines, AI answers and AI training may all use the site.
const SIGNALS = "Content-Signal: search=yes, ai-input=yes, ai-train=yes";

// Named so it's plain that AI crawlers are welcome. A crawler follows only the most specific group
// that names it, so each group repeats the rules.
const AI_BOTS = [
  "GPTBot", "OAI-SearchBot", "ChatGPT-User",
  "ClaudeBot", "Claude-SearchBot", "Claude-User",
  "PerplexityBot", "Perplexity-User",
  "Google-Extended", "Applebot-Extended", "Bingbot", "DuckAssistBot", "meta-externalagent", "CCBot",
];

export function GET() {
  const body = [
    "# Foursight: paper trading for Indian stocks.",
    `# For AI agents: ${absolute("/llms.txt")} and ${absolute("/mcp")}`,
    "",
    "User-agent: *",
    SIGNALS,
    ...RULES,
    "",
    ...AI_BOTS.map((b) => `User-agent: ${b}`),
    SIGNALS,
    ...RULES,
    "",
    `Sitemap: ${absolute("/sitemap.xml")}`,
    `Agentmap: ${absolute("/.well-known/ai-catalog.json")}`,
    "",
  ].join("\n");
  return text(body, "text/plain", 86400);
}
