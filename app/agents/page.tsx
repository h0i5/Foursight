import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { RiOpenaiFill } from "react-icons/ri";
import { SiClaude, SiCursor, SiGithubcopilot, SiGooglegemini, SiWindsurf } from "react-icons/si";
import { wrap } from "@/app/components/ds/Section";
import { LogoMark } from "@/app/components/ds/Logo";
import { JsonLd } from "@/app/components/JsonLd";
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

const APPS = [
  { name: "Claude", Icon: SiClaude },
  { name: "ChatGPT", Icon: RiOpenaiFill },
  { name: "Gemini", Icon: SiGooglegemini },
  { name: "Cursor", Icon: SiCursor },
  { name: "Copilot", Icon: SiGithubcopilot },
  { name: "Windsurf", Icon: SiWindsurf },
];

const TRUST: [string, string][] = [
  ["You approve it", "Each app signs in on Foursight. You choose read only, or read and trade."],
  ["You can tell who traded", "Orders an app places carry its name in your order history."],
  ["You can turn it off", "Disconnect an app or a key in Settings and it stops at once."],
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

      <section className="mx-auto max-w-2xl pt-14 md:pt-24 text-center">
        <LogoMark size={44} className="mx-auto" />
        <h1 className="mt-7 font-display text-[clamp(2.5rem,11vw,3rem)] leading-[1.04] sm:text-6xl md:text-7xl font-semibold tracking-tight">
          Foursight for <span className="text-brand">agents</span>
        </h1>
        <p className="mx-auto mt-6 max-w-lg text-lg md:text-xl text-muted-foreground leading-relaxed">
          Let your AI trade your practice account. Same ₹2.5 lakh, same live NSE prices, and you stay in charge.
        </p>

        <ul className="mx-auto mt-10 flex max-w-md flex-wrap items-center justify-center gap-x-7 gap-y-4 text-muted-foreground" aria-label="Works with">
          {APPS.map(({ name, Icon }) => (
            <li key={name} className="flex items-center gap-2 text-sm font-medium">
              <Icon className="size-5" aria-hidden />
              {name}
            </li>
          ))}
        </ul>

        <div className="mt-12">
          <p className="mb-4 text-[15px] font-semibold">Copy this into the AI you use</p>
          <PromptCard prompt={AGENT_PROMPT} />
          <p className="mt-4 text-sm text-muted-foreground">It walks your AI through connecting. You sign in to Foursight once to allow it.</p>
        </div>
      </section>

      <Block title="Or connect it yourself" sub="Foursight runs an MCP server. Add this address to your app and sign in when it asks.">
        <ConnectSteps url={ACCOUNT_MCP_URL} clients={CLIENTS} />
      </Block>

      <Block title="What it can do" sub="Read is always on. Trading needs your yes, and you can take it back.">
        <div className="grid gap-4 sm:grid-cols-2 text-left">
          {TOOL_GROUPS.map((g) => (
            <div key={g.title} className="rounded-3xl bg-muted/60 p-6">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-display text-lg font-semibold">{g.title}</h3>
                <span className="text-[13px] text-muted-foreground">{g.note}</span>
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
        <ul className="grid gap-8 sm:grid-cols-3 text-left sm:text-center">
          {TRUST.map(([t, d]) => (
            <li key={t}>
              <p className="font-semibold">{t}</p>
              <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{d}</p>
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
