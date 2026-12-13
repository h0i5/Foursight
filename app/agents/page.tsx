import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowLeftRight, ArrowRight, Eye, Power, ShieldCheck, Tag } from "lucide-react";
import { wrap } from "@/app/components/ds/Section";
import { JsonLd } from "@/app/components/JsonLd";
import { AppChip, AppTile, FoursightTile } from "@/app/components/agents/AppTile";
import { AGENT_APPS, appNamed } from "@/app/lib/agent/apps";
import { ACCOUNT_MCP_URL, AGENT_FAQ, AGENT_PROMPT, CLIENTS, TOOL_GROUPS } from "@/app/lib/agent/connect";
import { breadcrumbs, pageMeta } from "@/app/lib/seo";
import { absolute, SITE_NAME } from "@/app/lib/site";
import { cn } from "@/app/lib/utils";
import { ConnectSteps } from "./ConnectSteps";
import { PromptCard } from "./PromptCard";

const DESCRIPTION =
  "Connect Claude, ChatGPT, Cursor or any MCP app to your Foursight paper trading account. Your AI reads prices, checks your portfolio and places practice trades on NSE stocks, with your permission.";

export const metadata = pageMeta({
  title: "Foursight for agents",
  description: DESCRIPTION,
  path: "/agents",
});

const TRUST: [React.ComponentType<{ className?: string }>, string, string][] = [
  [ShieldCheck, "You approve it", "Each app signs in on Foursight. You choose read only, or read and trade."],
  [Tag, "You can tell who traded", "Orders an app places carry its name in your order history."],
  [Power, "You can turn it off", "Disconnect an app or a key in Settings and it stops at once."],
];

const GROUP_ICON: Record<string, React.ComponentType<{ className?: string }>> = { Read: Eye, Trade: ArrowLeftRight };

const app = (name: string) => appNamed(name)!;

/** Tiles scattered round the headline on wide screens: [app, left or right %, top px, size, tilt, delay]. */
const SCATTER: [string, "left" | "right", number, number, number, number, number][] = [
  ["Claude", "left", 2, 40, 72, -8, 0],
  ["Cursor", "left", 13, 230, 56, 6, 1.2],
  ["Windsurf", "left", 6, 400, 52, -4, 2.4],
  ["ChatGPT", "right", 3, 60, 72, 7, 0.6],
  ["Gemini", "right", 12, 250, 58, -6, 1.8],
  ["Raycast", "right", 5, 410, 50, 5, 3],
];

/** A row of tiles with Foursight raised in the middle, for every screen size. */
const STACK = ["Claude", "ChatGPT", null, "Gemini", "Cursor"] as const;

function Block({ title, sub, children, className }: { title: string; sub?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("mx-auto w-full max-w-2xl pt-20 md:pt-28 text-center", className)}>
      <h2 className="font-display text-3xl md:text-4xl font-semibold tracking-tight">{title}</h2>
      {sub && <p className="mx-auto mt-3 max-w-md text-muted-foreground leading-relaxed">{sub}</p>}
      <div className="mt-10">{children}</div>
    </section>
  );
}

export default function Agents() {
  return (
    <div className={cn(wrap, "pb-24")}>
      <JsonLd
        data={[
          breadcrumbs([
            ["Home", "/"],
            ["Foursight for agents", "/agents"],
          ]),
          {
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            name: "Foursight MCP server",
            applicationCategory: "FinanceApplication",
            operatingSystem: "Any",
            url: absolute("/agents"),
            description: DESCRIPTION,
            offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
            isPartOf: { "@type": "WebSite", name: SITE_NAME, url: absolute("/") },
          },
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: AGENT_FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
          },
        ]}
      />

      <section className="relative mx-auto max-w-5xl pt-14 md:pt-20 text-center">
        <div className="pointer-events-none absolute inset-0 hidden lg:block" aria-hidden>
          {SCATTER.map(([name, side, x, y, size, tilt, delay]) => (
            <AppTile
              key={name}
              app={app(name)}
              size={size}
              className="tile-drift absolute"
              style={{ [side]: `${x}%`, top: y, "--tilt": `${tilt}deg`, animationDelay: `${delay}s` } as CSSProperties}
            />
          ))}
        </div>

        <div className="flex items-center justify-center" aria-hidden>
          {STACK.map((name, i) =>
            name ? (
              <AppTile
                key={name}
                app={app(name)}
                size={44}
                className={cn("relative", i < 2 ? "-mr-1.5" : "-ml-1.5", i % 2 ? "rotate-[6deg]" : "-rotate-[6deg]", (i === 0 || i === 4) && "translate-y-1.5 scale-90")}
              />
            ) : (
              <FoursightTile key="foursight" size={60} className="relative z-10 mx-1" />
            ),
          )}
        </div>

        <h1 className="mx-auto mt-8 max-w-2xl font-display text-[clamp(2.5rem,11vw,3rem)] leading-[1.04] sm:text-6xl md:text-7xl font-semibold tracking-tight">
          Foursight for <span className="text-brand">agents</span>
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-lg md:text-xl text-muted-foreground leading-[1.8]">
          Let <AppChip app={app("Claude")} />, <AppChip app={app("ChatGPT")} /> or any MCP app trade your practice account. Same ₹2.5 lakh, live NSE prices, and you stay in charge.
        </p>

        <div className="relative mx-auto mt-16 max-w-2xl">
          <div className="pointer-events-none absolute -top-8 right-8 flex gap-2" aria-hidden>
            <AppTile app={app("Le Chat")} size={44} className="rotate-[-10deg]" />
            <AppTile app={app("Zed")} size={44} className="-translate-y-2 rotate-[4deg]" />
            <AppTile app={app("Copilot")} size={44} className="rotate-[12deg]" />
          </div>
          <div className="brand-panel relative z-10 rounded-[2rem] p-2 sm:p-3">
            <p className="px-3 pb-3 pt-2 text-left text-[15px] font-semibold text-brand-foreground">Copy this into the AI you use</p>
            <PromptCard prompt={AGENT_PROMPT} />
            <p className="px-3 pb-1.5 pt-3 text-left text-sm text-brand-foreground/85">
              It walks your AI through connecting. You sign in to Foursight once to allow it.
            </p>
          </div>
        </div>
      </section>

      <section aria-label="Works with" className="mx-auto mt-16 max-w-3xl">
        <p className="text-center text-sm font-medium text-muted-foreground">Works with any app that can add an MCP server</p>
        <div className="tape-fade mt-4 overflow-hidden">
          <ul className="ticker flex w-max gap-3 py-3" style={{ animationDuration: "45s" }}>
            {[0, 1].map((copy) =>
              AGENT_APPS.map((a) => (
                <li key={`${copy}${a.name}`} aria-hidden={copy === 1} className="flex items-center gap-2.5 rounded-full border border-border bg-background py-1.5 pl-1.5 pr-4">
                  <AppTile app={a} size={30} />
                  <span className="text-sm font-semibold">{a.name}</span>
                </li>
              )),
            )}
          </ul>
        </div>
      </section>

      <Block title="Or connect it yourself" sub="Foursight runs an MCP server. Add this address to your app and sign in when it asks.">
        <ConnectSteps url={ACCOUNT_MCP_URL} clients={CLIENTS} />
      </Block>

      <Block title="What it can do" sub="Read is always on. Trading needs your yes, and you can take it back.">
        <div className="grid gap-4 sm:grid-cols-2 text-left">
          {TOOL_GROUPS.map((g) => (
            <div key={g.title} className="rounded-3xl bg-muted/60 p-6">
              <div className="flex items-center gap-3">
                {(() => {
                  const Icon = GROUP_ICON[g.title] ?? Eye;
                  return (
                    <span className="grid size-10 place-items-center rounded-xl bg-brand text-brand-foreground">
                      <Icon className="size-5" />
                    </span>
                  );
                })()}
                <div>
                  <h3 className="font-display text-lg font-semibold leading-tight">{g.title}</h3>
                  <p className="text-[13px] text-muted-foreground">{g.note}</p>
                </div>
              </div>
              <ul className="mt-4 space-y-3">
                {g.tools.map(([name, what]) => (
                  <li key={name}>
                    <code className="font-mono text-[13px]">{name}</code>
                    <p className="text-sm text-muted-foreground">{what}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Block>

      <Block title="Your account, your call">
        <ul className="grid gap-3 sm:grid-cols-3 text-left">
          {TRUST.map(([Icon, t, d]) => (
            <li key={t} className="rounded-3xl bg-muted/60 p-5">
              <span className="grid size-9 place-items-center rounded-full bg-brand/15 text-brand">
                <Icon className="size-[18px]" />
              </span>
              <p className="mt-4 font-semibold">{t}</p>
              <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{d}</p>
            </li>
          ))}
        </ul>
        <div className="mt-10 flex flex-wrap justify-center gap-x-6 gap-y-3 text-sm font-semibold">
          <Link href="/settings#connections" className="hit inline-flex items-center gap-1.5 text-brand hover:underline underline-offset-4">
            Connected apps and keys <ArrowRight className="size-3.5" aria-hidden />
          </Link>
          <Link href="/leaderboard" className="hit inline-flex items-center gap-1.5 text-brand hover:underline underline-offset-4">
            See the leaderboard <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </Block>

      <Block title="Questions">
        <dl className="divide-y divide-border text-left">
          {AGENT_FAQ.map(([q, a]) => (
            <div key={q} className="py-5">
              <dt className="font-semibold">{q}</dt>
              <dd className="mt-1.5 text-muted-foreground leading-relaxed">{a}</dd>
            </div>
          ))}
        </dl>
      </Block>
    </div>
  );
}
