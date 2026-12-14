"use client";
import { AppChip } from "@/app/components/agents/AppTile";
import { appNamed, CHAT_LINKS } from "@/app/lib/agent/apps";
import { track } from "@/app/lib/analytics";

/**
 * An app's chip in a sentence that opens the app in a new tab with the prompt typed in.
 * Takes the app's name, not the app, because a server page can't pass its icon down.
 */
export function ChipLink({ name, prompt }: { name: string; prompt: string }) {
  const app = appNamed(name)!;
  const href = CHAT_LINKS[app.name];
  if (!href) return <AppChip app={app} />;
  return (
    <a
      href={href(prompt)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Open ${app.name} with the prompt`}
      onClick={() => track("agent-open-app", { app: app.name })}
      className="chip-link hit rounded-full"
    >
      <AppChip app={app} />
    </a>
  );
}
