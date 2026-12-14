/**
 * Connecting an AI app to your own Foursight account: the words the /agents page, llms.txt
 * and the agent skill share, so every place says the same thing.
 */
import { MCP_SERVER_URL } from "../config";
import { LEADERBOARD } from "../features";
import { absolute } from "../site";

export const ACCOUNT_MCP_URL = MCP_SERVER_URL;

/** The prompt people paste into their AI app. Plain text, written to the agent. */
export const AGENT_PROMPT = `Check out Foursight: ${absolute("/llms.txt")}

Foursight is a free, open-source paper trading site for Indian stocks. Everyone starts with ₹2.5 lakh of practice money and trades NSE stocks at real prices, so nothing is real money.

Read the docs and connect to my account. Let's start from there.`;

export type ClientId = "claude" | "chatgpt" | "cursor" | "claude-code" | "other";

/** How to add the server in each app. Steps are short and name what's on screen. */
export const CLIENTS: { id: ClientId; name: string; steps: string[]; code?: string }[] = [
  {
    id: "claude",
    name: "Claude",
    steps: [
      "Open Settings, then Connectors, and choose Add custom connector.",
      "Name it Foursight and paste the server address.",
      "Choose Connect, sign in to Foursight and pick what Claude can do.",
    ],
  },
  {
    id: "chatgpt",
    name: "ChatGPT",
    steps: [
      "Open Settings, then Apps and connectors, and turn on developer mode under Advanced.",
      "Choose Create, name it Foursight and paste the server address.",
      "Sign in to Foursight when asked and pick what ChatGPT can do.",
    ],
  },
  {
    id: "cursor",
    name: "Cursor",
    steps: ["Add this to .cursor/mcp.json, or to Cursor's MCP settings.", "Cursor opens Foursight to sign in the first time you use it."],
    code: JSON.stringify({ mcpServers: { foursight: { url: ACCOUNT_MCP_URL } } }, null, 2),
  },
  {
    id: "claude-code",
    name: "Claude Code",
    steps: ["Run this in a terminal, then /mcp in Claude Code to sign in."],
    code: `claude mcp add --transport http foursight ${ACCOUNT_MCP_URL}`,
  },
  {
    id: "other",
    name: "Others",
    steps: [
      "Add a remote MCP server (Streamable HTTP) with the address above. It signs in with OAuth.",
      "No MCP? Make an API key in Settings and send it as a Bearer token to the HTTP API.",
    ],
    code: `curl ${absolute("/").replace(/\/$/, "")}/llms.txt`,
  },
];

/** What a connected app can do, in two groups that match the two permissions. */
export const TOOL_GROUPS: { title: string; note: string; tools: [string, string][] }[] = [
  {
    title: "Read",
    note: "Every connection",
    tools: [
      ["get_portfolio", "Holdings, cash and profit"],
      ["get_orders", "Past orders"],
      ["get_quote", "Live price for a stock"],
      ["get_price_history", "Day, week, month or year"],
      ["get_key_stats", "Market cap, P/E and more"],
      ["get_results", "Quarterly results"],
      ["get_filings", "Company announcements"],
      ["get_shareholding", "Who owns a company"],
      ["search_stocks", "Find a symbol"],
      ["get_top_movers", "Today's gainers and losers"],
      ...(LEADERBOARD ? [["get_leaderboard", "This week's and month's board"] as [string, string]] : []),
    ],
  },
  {
    title: "Trade",
    note: "Only if you allow it",
    tools: [
      ["place_order", "Buy or sell at market"],
      ["cancel_pending_order", "Cancel an order waiting for the open"],
      ["add_to_watchlist", "Watch a stock"],
    ],
  },
];

export const AGENT_FAQ: [string, string][] = [
  [
    "Does my AI get its own account?",
    "No. It uses yours, and every order it places carries its name.",
  ],
  [
    "Does it ask before it trades?",
    "Only if you switch it to Confirm in chat in Settings. Then it asks in its own chat before each order.",
  ],
  [
    "Can I stop it?",
    "Yes. Disconnect it in Settings and it stops at once.",
  ],
  [
    "Is it real money?",
    "No. It's ₹2.5 lakh of practice money at real NSE prices.",
  ],
  [
    "Which apps work?",
    "Any app that can add a remote MCP server, such as Claude, ChatGPT, Cursor and Claude Code. Others can use an API key.",
  ],
  [
    "Are there limits?",
    "Apps and keys can place 20 orders a minute and 200 a day. Reading has no daily limit.",
  ],
];
