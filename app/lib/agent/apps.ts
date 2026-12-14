import type { IconType } from "react-icons";
import { RiOpenaiFill } from "react-icons/ri";
import {
  SiClaude,
  SiCursor,
  SiGithubcopilot,
  SiMistralai,
  SiRaycast,
  SiWindsurf,
  SiZedindustries,
} from "react-icons/si";
import { GeminiIcon } from "./GeminiIcon";

/**
 * Apps that can add a remote MCP server, with the colour each one's mark is drawn in.
 * `ink` means the page's own text colour, for marks that are black on white.
 */
export type AgentApp = {
  name: string;
  Icon: IconType;
  color: string | "ink";
  domains?: string[];
};

export const AGENT_APPS: AgentApp[] = [
  {
    name: "Claude",
    Icon: SiClaude,
    color: "#D97757",
    domains: ["claude.ai", "anthropic.com"],
  },
  {
    name: "ChatGPT",
    Icon: RiOpenaiFill,
    color: "ink",
    domains: ["chatgpt.com", "openai.com"],
  },
  {
    name: "Gemini",
    Icon: GeminiIcon,
    color: "#4285F4",
    domains: ["gemini.google.com"],
  },
  {
    name: "Cursor",
    Icon: SiCursor,
    color: "ink",
    domains: ["cursor.com", "cursor.sh"],
  },
  {
    name: "Copilot",
    Icon: SiGithubcopilot,
    color: "ink",
    domains: ["github.com", "vscode.dev"],
  },
  {
    name: "Windsurf",
    Icon: SiWindsurf,
    color: "#0DA58B",
    domains: ["windsurf.com", "codeium.com"],
  },
  {
    name: "Le Chat",
    Icon: SiMistralai,
    color: "#FA520F",
    domains: ["mistral.ai"],
  },
  {
    name: "Raycast",
    Icon: SiRaycast,
    color: "#FF6363",
    domains: ["raycast.com"],
  },
  {
    name: "Zed",
    Icon: SiZedindustries,
    color: "#2F6BE5",
    domains: ["zed.dev"],
  },
];

export const appNamed = (name: string) =>
  AGENT_APPS.find((a) => a.name === name);

/**
 * The app behind a sign-in request, only when Foursight checked where it's published.
 * An app's own name is whatever it says it is, so the name alone never picks a logo.
 */
export function appForDomain(
  domain: string | undefined | null,
): AgentApp | undefined {
  if (!domain) return undefined;
  const d = domain.toLowerCase();
  return AGENT_APPS.find((a) =>
    a.domains?.some((x) => d === x || d.endsWith(`.${x}`)),
  );
}

/**
 * Opens an AI app in a new chat with a prompt typed in. Claude and ChatGPT take one in the link;
 * apps with no entry here can't, so copy the prompt for them instead.
 */
export const CHAT_LINKS: Record<string, (prompt: string) => string> = {
  Claude: (q) => `https://claude.ai/new?q=${encodeURIComponent(q)}`,
  ChatGPT: (q) => `https://chatgpt.com/?q=${encodeURIComponent(q)}`,
};
