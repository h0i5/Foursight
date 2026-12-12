import { getIndexDay, getIndexQuotes, indexBySlug } from "@/app/lib/indices";
import { QuoteCard } from "../../lib/cards";
import { asOf, changeText, ogImage, points } from "../../lib/render";
import { DARK } from "../../lib/theme";

const within = <T,>(p: Promise<T>, ms: number, fallback: T) =>
  Promise.race([p.catch(() => fallback), new Promise<T>((r) => setTimeout(() => r(fallback), ms))]);

// Link-preview card for an index page: exchange mark, today's level and change, and the day's chart.
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const info = indexBySlug(decodeURIComponent(slug)) ?? indexBySlug("nifty-50")!;
  const [quotes, day] = await Promise.all([
    within(getIndexQuotes(), 4000, {} as Awaited<ReturnType<typeof getIndexQuotes>>),
    within(getIndexDay(info.id), 4000, []),
  ]);
  const q = quotes[info.id];
  return ogImage(
    <QuoteCard
      t={DARK}
      icon={{ kind: "index", exchange: info.exchange, badge: info.badge }}
      name={info.name}
      sub={`${info.exchange} index`}
      value={q ? points(q.value) : null}
      up={(q?.change ?? 0) >= 0}
      change={q ? changeText(q.change, q.changePct) : null}
      asOf={q ? asOf(day.length ? day[day.length - 1][0] : null) : null}
      series={day.map((p) => p[1])}
      fallback="Today's level, day change and chart, with the week, month and year."
    />,
    q ? undefined : 300,
  );
}
