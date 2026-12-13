import Link from "next/link";
import { cn } from "@/app/lib/utils";
import { wrap } from "@/app/components/ds/Section";
import type { Block, Item, LegalDoc } from "@/app/legal/content";

const PAGES = [
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
] as const;

/** Plain text with `code` in backticks and email addresses as mail links. */
function Text({ children }: { children: string }) {
  return (
    <>
      {children.split(/(`[^`]+`|[\w.+-]+@[\w-]+\.[\w.]+)/g).map((part, i) => {
        if (part.startsWith("`") && part.endsWith("`")) {
          return (
            <code key={i} className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[13px] text-foreground">
              {part.slice(1, -1)}
            </code>
          );
        }
        if (/^[\w.+-]+@[\w-]+\.[\w.]+$/.test(part)) {
          return (
            <a key={i} href={`mailto:${part}`} className="text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground">
              {part}
            </a>
          );
        }
        return part;
      })}
    </>
  );
}

function ListItem({ item }: { item: Item }) {
  if (typeof item === "string") return <Text>{item}</Text>;
  return (
    <>
      <span className="font-medium text-foreground">{item.lead}.</span> <Text>{item.text}</Text>
    </>
  );
}

function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-3">
      {blocks.map((b, i) =>
        "p" in b ? (
          <p key={i}>
            <Text>{b.p}</Text>
          </p>
        ) : (
          <ul key={i} className="space-y-2.5">
            {b.list.map((item, j) => (
              <li key={j} className="relative pl-5">
                <span aria-hidden className="absolute left-0 top-[0.7em] size-1.5 rounded-full bg-brand" />
                <ListItem item={item} />
              </li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}

/**
 * Terms and Privacy: the switch between them, the title and date, then the text. On wide
 * screens a contents list stays beside the text. Server-rendered, so nothing moves on load.
 */
export function LegalPage({ doc, path }: { doc: LegalDoc; path: "/terms" | "/privacy" }) {
  const other = PAGES.find((p) => p.href !== path)!;
  return (
    <div className={cn(wrap, "pt-6 md:pt-10 pb-16")}>
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_200px] lg:gap-16 xl:grid-cols-[minmax(0,1fr)_220px]">
        <article className="max-w-[680px]">
          <nav aria-label="Legal" className="-ml-[9px] flex items-center gap-0.5">
            {PAGES.map((p) => (
              <Link
                key={p.href}
                href={p.href}
                aria-current={p.href === path ? "page" : undefined}
                className={cn(
                  "hit flex h-8 items-center rounded-full px-[9px] text-[13px] transition-colors",
                  p.href === path ? "font-semibold text-foreground" : "font-medium text-muted-foreground hover:text-foreground",
                )}
              >
                {p.label}
              </Link>
            ))}
          </nav>

          <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight md:text-4xl">{doc.title}</h1>
          <p className="mt-2 text-[13px] text-muted-foreground">Updated {doc.updated}</p>
          <p className="mt-6 text-[17px] leading-relaxed text-foreground/85">
            <Text>{doc.intro}</Text>
          </p>

          <div className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
            {doc.sections.map((s) => (
              <section key={s.id} id={s.id} className="scroll-mt-24 border-t border-border pt-6 mt-8 first:mt-10">
                <h2 className="mb-3 font-display text-lg font-semibold tracking-tight text-foreground">{s.title}</h2>
                <Blocks blocks={s.blocks} />
              </section>
            ))}
          </div>

          <Link
            href={other.href}
            className="mt-12 inline-flex items-center gap-1 text-[14px] font-semibold text-brand underline-offset-4 hover:underline"
          >
            Read the {other.href === "/terms" ? "Terms of Service" : "Privacy Policy"} →
          </Link>
        </article>

        <aside className="hidden lg:block">
          <nav aria-label="On this page" className="sticky top-24 pt-[52px]">
            <p className="text-[13px] font-medium text-foreground">On this page</p>
            <ul className="mt-3 space-y-0.5 text-[13px]">
              {doc.sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="flex h-7 items-center text-muted-foreground transition-colors hover:text-foreground">
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
      </div>
    </div>
  );
}
