import { Check } from "lucide-react";
import { AppTile, FoursightTile } from "@/app/components/agents/AppTile";
import { appNamed } from "@/app/lib/agent/apps";
import { TOOL_GROUPS } from "@/app/lib/agent/connect";
import { LEADERBOARD } from "@/app/lib/features";
import { Tooltip } from "@/app/components/ds/Tooltip";

const claude = appNamed("Claude")!;
const chatgpt = appNamed("ChatGPT")!;

const SUMMARY: Record<string, string> = {
  Read: LEADERBOARD
    ? "Your holdings, orders, prices, charts, company data and the leaderboard."
    : "Your holdings, orders, prices, charts and company data.",
  Trade: "Buy or sell at market, cancel queued orders, watch stocks.",
};

/** What a read looks like from inside a chat: a question, the tool it calls, the answer. */
function ReadStage() {
  return (
    <div className="stage-dots flex h-full flex-col justify-center gap-2.5 p-4">
      <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-foreground px-3.5 py-2 text-[13px] text-background">
        How did my portfolio do today?
      </div>
      <div className="flex items-start gap-2">
        <AppTile app={claude} size={28} />
        <div className="min-w-0 space-y-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-background px-2.5 py-1 font-mono text-[11px] text-muted-foreground shadow-[0_0_0_1px_rgb(var(--border))]">
            <Check className="size-3 text-brand" strokeWidth={3} />
            get_portfolio
          </span>
          <div className="rounded-2xl rounded-tl-md bg-background px-3.5 py-2 text-[13px] shadow-[0_0_0_1px_rgb(var(--border))]">
            Up <span className="font-semibold text-brand tabular-nums">₹1,240</span> today. 4 of 6 holdings are green.
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * What a trade looks like with Confirm in chat on: the setting, then the app asking in its own
 * chat. Foursight shows no approval screen; with Autopilot the order just goes through.
 */
function TradeStage() {
  return (
    <div className="brand-panel flex h-full flex-col items-center justify-center gap-3 p-4">
      <div className="flex rounded-full bg-background/70 p-0.5 text-[11px] font-medium shadow-[0_0_0_1px_rgb(var(--border))]">
        <span className="rounded-full px-2.5 py-1 text-muted-foreground">Autopilot</span>
        <span className="rounded-full bg-background px-2.5 py-1 text-foreground shadow-sm">Confirm in chat</span>
      </div>
      <div className="w-full max-w-[248px] rounded-2xl bg-background p-2 shadow-[0_18px_40px_-16px_rgb(0_0_0/0.45)]">
        <div className="flex items-center gap-2 px-1.5 pt-1.5">
          <AppTile app={chatgpt} size={24} />
          <span className="text-[13px] font-semibold">Place this order?</span>
        </div>
        <div className="mt-2 flex items-baseline justify-between px-1.5 text-[13px]">
          <span className="font-semibold">Buy 5 TCS</span>
          <span className="text-muted-foreground">at market</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-1.5 text-[12px] font-medium">
          <span className="rounded-lg bg-muted py-1.5 text-center">Decline</span>
          <span className="rounded-lg bg-foreground py-1.5 text-center text-background">Confirm</span>
        </div>
      </div>
    </div>
  );
}

const STAGE: Record<string, () => React.ReactElement> = { Read: ReadStage, Trade: TradeStage };

/** The two kinds of access, each with a small picture of it in use and the tools it covers. */
export function ToolCards() {
  return (
    <div className="grid gap-4 text-left sm:grid-cols-2">
      {TOOL_GROUPS.map((g) => {
        const Stage = STAGE[g.title] ?? ReadStage;
        return (
          <article key={g.title} className="flex flex-col overflow-hidden rounded-3xl bg-muted/60 p-2">
            <div aria-hidden className="h-[208px] overflow-hidden rounded-2xl bg-muted">
              <Stage />
            </div>
            <div className="flex flex-1 flex-col p-4">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-display text-lg font-semibold leading-tight">{g.title}</h3>
                <span className="text-[13px] text-muted-foreground">{g.note}</span>
              </div>
              <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{SUMMARY[g.title]}</p>
              <ul className="mt-4 flex flex-wrap gap-1.5">
                {g.tools.map(([name, what]) => (
                  <Tooltip key={name} content={what}>
                    <li className="rounded-lg bg-background px-2 py-1 font-mono text-[11.5px] shadow-[0_0_0_1px_rgb(var(--border))]">{name}</li>
                  </Tooltip>
                ))}
              </ul>
            </div>
          </article>
        );
      })}
    </div>
  );
}
