import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowRight } from "lucide-react";
import { wrap } from "@/app/components/ds/Section";
import { JsonLd } from "@/app/components/JsonLd";
import { AppChip, AppMark, AppTile, FoursightTile } from "@/app/components/agents/AppTile";
import { AGENT_APPS, appNamed } from "@/app/lib/agent/apps";
import { ACCOUNT_MCP_URL, AGENT_FAQ, AGENT_PROMPT, CLIENTS } from "@/app/lib/agent/connect";
import { breadcrumbs, pageMeta } from "@/app/lib/seo";
import { absolute, SITE_NAME } from "@/app/lib/site";
import { cn } from "@/app/lib/utils";
import { ConnectSteps } from "./ConnectSteps";
import { PointerField } from "./PointerField";
import { PromptCard } from "./PromptCard";
import { ToolCards } from "./ToolCards";
import { TrustCards } from "./TrustCards";

const DESCRIPTION =
  "Connect Claude, ChatGPT, Cursor or any MCP app to your Foursight paper trading account. Your AI reads prices, checks your portfolio and places practice trades on NSE stocks, with your permission.";

export const metadata = pageMeta({
  title: "Foursight for agents",
  description: DESCRIPTION,
  path: "/agents",
});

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

/** Tiles peeking over the top of the prompt panel: [app, tilt and lift]. */
const PEEK: [string, string][] = [
  ["Le Chat", "rotate-[-10deg]"],
  ["Zed", "-translate-y-2 rotate-[4deg]"],
  ["Copilot", "rotate-[12deg]"],
];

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

      <PointerField className="relative mx-auto max-w-5xl pt-14 md:pt-20 text-center">
        <section>
          <div className="pointer-events-none absolute inset-0 hidden lg:block" aria-hidden>
            {SCATTER.map(([name, side, x, y, size, tilt, delay], i) => (
              <span key={name} data-repel="1" className="absolute" style={{ [side]: `${x}%`, top: y }}>
                <span className="pop-in block" style={{ "--d": `${0.45 + i * 0.08}s`, "--from": `${tilt * 3}deg` } as CSSProperties}>
                  <AppTile
                    app={app(name)}
                    size={size}
                    className="tile-drift"
                    style={{ "--tilt": `${tilt}deg`, animationDelay: `${delay}s` } as CSSProperties}
                  />
                </span>
              </span>
            ))}
          </div>

          <div className="flex items-center justify-center" aria-hidden>
            {STACK.map((name, i) =>
              name ? (
                <span key={name} data-repel="0.5" className={cn("relative block", i < 2 ? "-mr-1.5" : "-ml-1.5")}>
                  <span className="pop-in block" style={{ "--d": `${0.08 + Math.abs(i - 2) * 0.08}s` } as CSSProperties}>
                    <AppTile
                      app={app(name)}
                      size={44}
                      className={cn(i % 2 ? "rotate-[6deg]" : "-rotate-[6deg]", (i === 0 || i === 4) && "translate-y-1.5 scale-90")}
                    />
                  </span>
                </span>
              ) : (
                <span key="foursight" data-repel="0.25" className="relative z-10 mx-1 block">
                  <span className="pop-in block" style={{ "--d": "0s", "--from": "0deg" } as CSSProperties}>
                    <FoursightTile size={60} />
                  </span>
                </span>
              ),
            )}
          </div>

          <h1
            className="rise-in mx-auto mt-8 max-w-2xl font-display text-[clamp(2.5rem,11vw,3rem)] leading-[1.04] sm:text-6xl md:text-7xl font-semibold tracking-tight"
            style={{ "--d": "0.18s" } as CSSProperties}
          >
            Foursight for <span className="text-brand">agents</span>
          </h1>
          <p
            className="rise-in mx-auto mt-6 max-w-xl text-lg md:text-xl text-muted-foreground leading-[1.8]"
            style={{ "--d": "0.28s" } as CSSProperties}
          >
            Let <AppChip app={app("Claude")} />, <AppChip app={app("ChatGPT")} /> or any MCP app trade your practice account. Same ₹2.5 lakh, live NSE prices, and you stay in charge.
          </p>

          <div className="relative mx-auto mt-16 max-w-2xl">
            <div className="pointer-events-none absolute -top-8 right-8 flex gap-2" aria-hidden>
              {PEEK.map(([name, cls], i) => (
                <span key={name} data-repel="0.8" className="block">
                  <span className="peek-up block" style={{ "--d": `${0.7 + i * 0.09}s` } as CSSProperties}>
                    <AppTile app={app(name)} size={44} className={cls} />
                  </span>
                </span>
              ))}
            </div>
            <div className="rise-in brand-panel relative z-10 rounded-[2rem] p-2 sm:p-3" style={{ "--d": "0.4s" } as CSSProperties}>
              <p className="px-3 pb-3 pt-2 text-left text-[15px] font-semibold text-brand-foreground">Copy this into the AI you use</p>
              <PromptCard prompt={AGENT_PROMPT} />
              <p className="px-3 pb-1.5 pt-3 text-left text-sm text-brand-foreground/85">
                It walks your AI through connecting. You sign in to Foursight once to allow it.
              </p>
            </div>
          </div>
        </section>
      </PointerField>

      <section aria-label="Works with" className="mx-auto mt-16 max-w-3xl">
        <p className="text-center text-sm font-medium text-muted-foreground">Works with any app that can add an MCP server</p>
        <div className="tape-fade mt-4 overflow-hidden">
          <ul className="ticker flex w-max gap-3 py-3" style={{ animationDuration: "45s" }}>
            {[0, 1].map((copy) =>
              AGENT_APPS.map((a) => (
                <li key={`${copy}${a.name}`} aria-hidden={copy === 1} className="flex items-center gap-2 rounded-full border border-border bg-background py-2 pl-3.5 pr-4">
                  <AppMark app={a} size={18} />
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

      <Block title="What it can do" sub="Read is always on. Trading is your call: give an app read and trade, and pick Autopilot or Confirm in chat for it." className="max-w-3xl">
        <ToolCards />
      </Block>

      <Block title="Your account, your call" className="max-w-3xl">
        <TrustCards />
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
