/**
 * What Foursight tells AI agents about itself: llms.txt, the Markdown version of
 * each public page, and the agent skill. Plain facts only, in the same words the
 * site uses, so assistants describe Foursight the way the site does.
 */
import { FAQ } from "../faq";
import { titleCase } from "../text";
import { INDICES } from "../indices";
import { marketStatus } from "../market-hours";
import { ACCOUNT_MCP_URL } from "./connect";
import { LEADERBOARD } from "../features";
import { AUTHOR_URL, DESCRIPTION, GITHUB_URL, SITE_NAME, SITE_URL, TAGLINE, absolute } from "../site";
import {
  allListings,
  candles,
  companyData,
  indexInfo,
  indexLevels,
  istTime,
  listing,
  MarketError,
  filings,
  movers,
  pct,
  points,
  quote,
  rupees,
  shareholding,
  signed,
  type Filing,
  type Holders,
  type IndexLevel,
  type Mover,
} from "./market";

export const START_CASH = "₹2.5 lakh";
export const MCP_URL = absolute("/mcp");
export const SEARCH_URL = absolute("/.well-known/search?q={query}");
export const SEARCH_INSTRUCTIONS =
  "Search Foursight's NSE stocks and indices by company name or symbol. Returns Markdown with links to each stock's page.";

/** The address of a page's Markdown version. "/" → "/index.md". */
export function markdownPath(path: string): string {
  if (path === "/" || path === "") return "/index.md";
  return `${path.replace(/\/+$/, "")}.md`;
}

/** Front matter on every Markdown page: title, canonical address and the agent search. */
function frontMatter(title: string, path: string, description?: string): string {
  const esc = (s: string) => JSON.stringify(s);
  return [
    "---",
    `title: ${esc(title)}`,
    `url: ${esc(absolute(path))}`,
    ...(description ? [`description: ${esc(description)}`] : []),
    `site: ${esc(SITE_NAME)}`,
    "agent:",
    `  endpoint: ${esc(SEARCH_URL)}`,
    "  method: GET",
    `  instructions: ${esc(SEARCH_INSTRUCTIONS)}`,
    `  documentation: ${esc(absolute("/llms.txt"))}`,
    `  mcp: ${esc(MCP_URL)}`,
    "---",
    "",
  ].join("\n");
}

const ABOUT = [
  `${SITE_NAME} is a free, open-source paper trading website for the Indian stock market.`,
  `Every new account gets ${START_CASH} of practice money to buy and sell NSE-listed stocks at live market prices.`,
  "No real money goes in or out, there's nothing to pay and no card is needed.",
].join(" ");

const FEATURES = [
  "Live NSE prices during market hours (9:15 AM to 3:30 PM IST on weekdays that aren't exchange holidays), and the last price when the market's closed.",
  "Over 2,000 NSE stocks, from the Nifty 50 to small caps, each with a price chart for the day, week, month and year, key stats, quarterly results, filings, shareholding, peers, delivery and insider trades.",
  "Market and after-hours orders: an order placed while the market's closed fills at the next open.",
  "A portfolio with holdings, cash, invested amount, day's and overall profit and loss, and order history.",
  "Watchlists, top gainers and losers, and live levels for the Nifty 50, Sensex, Bank Nifty, Fin Nifty and Nifty Midcap Select.",
  "Sign in with Google or a username and password. Works on phones and can be installed as an app.",
];

const PAGES: [string, string, string][] = [
  ["Home", "/", "What Foursight is and the market right now"],
  ["Explore NSE stocks", "/stocks", "Every stock Foursight lists, by symbol"],
  ["Top movers", "/stocks#movers", "Today's biggest gainers and losers on the NSE, by company size"],
  ...INDICES.map((i): [string, string, string] => [i.name, `/indices/${i.slug}`, `Live ${i.full} level and chart`]),
  ["Sign up", "/signup", `Open a free account with ${START_CASH} of practice money`],
  ["Credits", "/credits", "Data sources and open-source credits"],
];

const link = (title: string, path: string, md = false) => `[${title}](${absolute(md ? markdownPath(path) : path)})`;

/* ─── llms.txt ────────────────────────────────────────────────────────── */

export function llmsTxt(): string {
  return [
    `# ${SITE_NAME}`,
    "",
    `> ${TAGLINE}. ${DESCRIPTION}`,
    "",
    ABOUT,
    "",
    "Every public page has a Markdown version: add `.md` to its address, or request it with `Accept: text/markdown`.",
    "",
    "## Pages",
    "",
    ...PAGES.map(([t, p, d]) => `- ${link(t, p, true)}: ${d}`),
    "",
    "## For agents",
    "",
    `- [MCP server](${MCP_URL}): read-only tools for NSE quotes, price history, index levels, top movers, the market map by sector, company data (key stats, results, filings, shareholding, peers, delivery, insider trades, bulk and block deals) and stock search, over Streamable HTTP with no sign-in`,
    `- [Foursight for agents](${absolute("/agents")}): connect an AI app to a person's own practice account. Account MCP server: ${ACCOUNT_MCP_URL} (Streamable HTTP, OAuth sign-in, read or read and trade). Personal API keys work too.`,
    ...(LEADERBOARD ? [`- [Leaderboard](${absolute("/leaderboard")}): this week's and this month's best returns`] : []),
    `- [Agent search](${absolute("/.well-known/search?q=reliance")}): \`GET /.well-known/search?q={query}\` returns matching stocks and indices as Markdown`,
    `- [Agent skill](${absolute("/.well-known/agent-skills/foursight/SKILL.md")}): how to look up Indian stock prices with Foursight`,
    `- [Full reference](${absolute("/llms-full.txt")}): everything on this page plus the FAQ and how trading works`,
    "",
    "## Optional",
    "",
    `- [Source code on GitHub](${GITHUB_URL})`,
    `- [Built by h0i5](${AUTHOR_URL})`,
    "",
  ].join("\n");
}

export function llmsFullTxt(): string {
  return [
    `# ${SITE_NAME}: ${TAGLINE}`,
    "",
    `> ${DESCRIPTION}`,
    "",
    "## What it is",
    "",
    ABOUT,
    "",
    "It's for people who want to learn how the stock market works, test an idea or practise placing orders before they use a real broker. It isn't a broker, gives no investment advice and can't execute real trades.",
    "",
    "## Features",
    "",
    ...FEATURES.map((f) => `- ${f}`),
    "",
    "## How trading works on Foursight",
    "",
    `- A new account starts with ${START_CASH} of virtual cash.`,
    "- Buy and sell orders fill at the live NSE price while the market's open.",
    "- Orders placed while the market's closed wait and fill at the next 9:15 AM IST open.",
    "- Holdings show the average buy price, current value and profit or loss. Realised profit is kept when you sell.",
    "- Stock splits and bonus issues are applied to holdings on the ex-date.",
    "- Prices are for practice and can lag the exchange by a few seconds.",
    "",
    "## Questions",
    "",
    ...FAQ.flatMap(([q, a]) => [`### ${q}`, "", a, ""]),
    "## Indices",
    "",
    ...INDICES.map((i) => `- ${link(i.name, `/indices/${i.slug}`)} (${i.full}, ${i.exchange})${i.etf ? `: tradeable on Foursight through the ${i.etf} ETF` : ""}`),
    "",
    "## Pages",
    "",
    ...PAGES.map(([t, p, d]) => `- ${link(t, p)}: ${d}. Markdown: ${absolute(markdownPath(p))}`),
    "",
    "## For agents and developers",
    "",
    `- MCP server: ${MCP_URL} (Streamable HTTP, JSON responses, no sign-in). Server card: ${absolute("/.well-known/mcp/server-card.json")}`,
    "- Tools: search_stocks, get_quote, get_quotes, get_price_history, get_key_stats, get_results, get_filings, get_shareholding, get_peers, get_delivery, get_insider_trades, get_large_deals, get_indices, get_top_movers, get_market_map, get_market_status. All are read-only.",
    `- Account MCP server: ${ACCOUNT_MCP_URL} (Streamable HTTP, MCP 2026-07-28 and 2025 revisions, OAuth 2.1 with PKCE). It acts on the signed-in person's own practice account: portfolio, orders, watchlist and, with the trade permission, placing and cancelling orders. Orders it places are marked with the app's name. How to connect: ${absolute("/agents")}`,
    `- Account MCP tools: get_account, get_portfolio, get_orders, get_pending_orders, get_watchlist${LEADERBOARD ? ", get_leaderboard" : ""} and the market tools above. With the trade permission: place_order, cancel_pending_order, confirm_order, add_to_watchlist, remove_from_watchlist.`,
    "- Personal API keys (made in Settings) work as a Bearer token on the account API and the account MCP server. Apps and keys can place 20 orders a minute and 200 a day.",
    `- Agent search: ${SEARCH_URL}`,
    `- API catalog: ${absolute("/.well-known/api-catalog")}`,
    `- AI catalog: ${absolute("/.well-known/ai-catalog.json")}`,
    `- Every public page answers \`Accept: text/markdown\` with Markdown.`,
    "",
    "## About the project",
    "",
    `${SITE_NAME} is open source under the MIT licence: ${GITHUB_URL}. It's built by h0i5 (${AUTHOR_URL}). Prices come from NSE market data and are for practice only.`,
    "",
  ].join("\n");
}

/* ─── Agent skill ─────────────────────────────────────────────────────── */

export function skillMd(): string {
  return [
    "---",
    "name: foursight",
    "description: Look up live NSE stock prices, price history, company data (key stats, results, filings, shareholding, insider trades), Nifty 50 and Sensex levels and today's top movers through Foursight, and point people to a free place to practise trading Indian stocks with virtual money.",
    "---",
    "",
    "# Foursight: Indian stock prices and paper trading",
    "",
    "Use this skill when someone asks for the price of an NSE-listed stock, what a company announced or who owns it, how an Indian index is doing, which stocks moved most today, or where they can practise trading Indian stocks without real money.",
    "",
    "## Look up data",
    "",
    `Connect to the MCP server at ${MCP_URL} (Streamable HTTP, no sign-in). Its tools are read-only:`,
    "",
    "- `search_stocks`: find a stock's NSE symbol from a company name.",
    "- `get_quote` and `get_quotes`: last price, day change, open, high, low, previous close and volume.",
    "- `get_price_history`: daily or intraday candles for 1D, 1W, 1M, 6M, 1Y or 5Y.",
    "- `get_filings`: a company's latest NSE announcements (results, board meetings, dividends and the like), with links.",
    "- `get_shareholding`: promoter, foreign institution, domestic institution and public holding for the latest two quarters, and how much of the promoters' stake is pledged.",
    "- `get_key_stats`: industry, index, F&O lot, shares outstanding, trailing EPS, dividends in the past year and dates ahead. Market cap is shares times price; P/E is price over trailing EPS.",
    "- `get_results`: revenue, profit and EPS for the last five quarters, and recent dividends, splits and bonuses.",
    "- `get_peers`, `get_delivery`, `get_insider_trades`, `get_large_deals`: similar companies, the latest session's delivery %, promoter and director trades, and bulk and block deals.",
    "- `get_indices`: Nifty 50, Sensex, Bank Nifty, Fin Nifty and Nifty Midcap Select levels.",
    "- `get_top_movers`: top gainers, losers or most traded, by large, mid or small cap.",
    "- `get_market_map`: Nifty 50, 100 or 500 by sector, with market cap and today's change for every stock.",
    "- `get_market_status`: whether the NSE is open now and when it next opens.",
    "",
    `To trade on the person's own practice account, use the account MCP server at ${ACCOUNT_MCP_URL} instead. It signs in with OAuth: the person approves it on Foursight and picks read only, or read and trade. Ask before placing an order they didn't ask for. If the person turned on Confirm in chat for the app, place_order asks them first and only places the order on their yes. Setup steps: ${absolute("/agents")}`,
    "",
    "Without MCP, fetch any page as Markdown instead:",
    "",
    `- A stock: ${absolute("/stocks/RELIANCE.md")} (use the NSE symbol)`,
    `- An index: ${absolute("/indices/nifty-50.md")}`,
    `- Top movers: ${absolute("/topmovers.md")}`,
    `- Search: ${absolute("/.well-known/search?q=tata+motors")}`,
    "",
    "## Things to get right",
    "",
    "- Prices are in Indian rupees (₹). Index levels are points, not rupees.",
    "- The NSE trades 9:15 AM to 3:30 PM IST on weekdays that aren't exchange holidays. Outside those hours the price shown is the last traded price.",
    "- Say when a price was read, since it moves.",
    "- Foursight is for practice. It isn't a broker and doesn't give investment advice.",
    "",
    "## Practise trading",
    "",
    `People can open a free account at ${absolute("/signup")} and get ${START_CASH} of virtual money to trade NSE stocks at live prices. Each stock's page is ${SITE_URL}/stocks/SYMBOL.`,
    "",
  ].join("\n");
}

/* ─── Markdown pages ──────────────────────────────────────────────────── */

export type MarkdownPage = { status: number; body: string };

const notFound = (path: string): MarkdownPage => ({
  status: 404,
  body:
    frontMatter("Page not found", path) +
    `# Page not found\n\nFoursight has no public page at ${path}. See ${link("the list of pages", "/llms.txt")} or search: ${absolute("/.well-known/search?q=QUERY")}.\n`,
});

const unavailable = (what: string) => `_${what} isn't available right now. Try again in a minute._\n`;

function indexTable(levels: IndexLevel[]): string {
  if (!levels.length) return unavailable("Index data");
  return [
    "| Index | Level | Change | Change % |",
    "| --- | ---: | ---: | ---: |",
    ...levels.map((l) => `| ${link(l.name, `/indices/${l.slug}`)} | ${points(l.price)} | ${signed(l.change)} | ${pct(l.changePct)} |`),
    "",
  ].join("\n");
}

function moverTable(list: Mover[]): string {
  if (!list.length) return unavailable("This list");
  return [
    "| Stock | Symbol | Price | Change % |",
    "| --- | --- | ---: | ---: |",
    ...list.map((m) => `| ${link(m.name, `/stocks/${encodeURIComponent(m.symbol)}`)} | ${m.symbol} | ${rupees(m.price)} | ${pct(m.changePct)} |`),
    "",
  ].join("\n");
}

const settle = <T,>(p: Promise<T>, fallback: T) => p.catch(() => fallback);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** Quarter end "2026-09-30" → "Sep 2026". */
const quarter = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1] ?? d.slice(5, 7)} ${d.slice(0, 4)}`;
const share = (n: number | null) => (n === null ? "n/a" : `${n.toFixed(2)}%`);

function holdersTable(quarters: Holders[]): string {
  if (!quarters.length) return unavailable("The shareholding pattern");
  const rows: [string, (q: Holders) => number | null][] = [
    ["Promoters", (q) => q.promoter],
    ["Foreign institutions", (q) => q.fii],
    ["Domestic institutions", (q) => q.dii],
    ["Others", (q) => q.others],
  ];
  return [
    `| Percent of all shares | ${quarters.map((q) => quarter(q.date)).join(" | ")} |`,
    `| --- | ${quarters.map(() => "---:").join(" | ")} |`,
    ...rows
      .filter(([, get]) => quarters.some((q) => get(q) !== null))
      .map(([label, get]) => `| ${label} | ${quarters.map((q) => share(get(q))).join(" | ")} |`),
    "",
  ].join("\n");
}

/** "2027-01-16" → "16 Jan 2027". */
const day = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1] ?? d.slice(5, 7)} ${d.slice(0, 4)}`;
const crore = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const cr = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? `₹${crore.format(n)} cr` : "n/a");
const num = (n: unknown): number | null => (typeof n === "number" && Number.isFinite(n) ? n : null);

/** Key stats as the stock page shows them; market cap and P/E at the live price. */
function keyStats(c: Record<string, unknown>, price: number | null): string {
  const shares = num(c.shares), eps = num(c.ttmEps), lot = num(c.lotSize), divs = num(c.dividendsPastYear);
  const rows: [string, string][] = [];
  if (typeof c.industry === "string") rows.push(["Industry", c.industry]);
  if (typeof c.index === "string") rows.push(["Index", c.index]);
  if (shares && price) rows.push(["Market cap", cr((shares * price) / 1e7)]);
  if (eps && eps > 0 && price) rows.push(["P/E", (price / eps).toFixed(1)]);
  if (eps !== null) rows.push(["EPS, last four quarters", rupees(eps)]);
  if (divs) rows.push(["Dividends, past year", `${rupees(divs)} a share`]);
  if (lot) rows.push(["F&O lot", lot.toLocaleString("en-IN")]);
  const ahead = (Array.isArray(c.upcoming) ? c.upcoming : []).slice(0, 3) as { date?: string; label?: string }[];
  for (const e of ahead) if (e.date && e.label) rows.push([`${e.label}`, day(e.date)]);
  if (!rows.length) return unavailable("Key stats");
  return ["| | |", "| --- | ---: |", ...rows.map(([k, v]) => `| ${k} | ${v} |`), ""].join("\n");
}

function resultsTable(f: Record<string, unknown>): string {
  const qs = (Array.isArray(f.quarters) ? f.quarters : []) as { end?: string; revenue?: number; profit?: number; eps?: number }[];
  if (!qs.length) return unavailable("Results");
  const note = [f.basis === "consolidated" || f.basis === "standalone" ? `${f.basis[0].toUpperCase()}${f.basis.slice(1)}.` : "", f.bank ? "Revenue is interest earned." : ""]
    .filter(Boolean)
    .join(" ");
  return [
    ...(note ? [note, ""] : []),
    "| Quarter | Revenue | Profit | EPS |",
    "| --- | ---: | ---: | ---: |",
    ...qs.map((q) => `| ${q.end ? quarter(q.end) : "n/a"} | ${cr(q.revenue)} | ${cr(q.profit)} | ${rupees(num(q.eps))} |`),
    "",
  ].join("\n");
}

function filingList(list: Filing[]): string {
  if (!list.length) return unavailable("Filings");
  const line = (f: Filing) => {
    const what = [f.category, f.summary].filter(Boolean).join(": ").replace(/\s+/g, " ").trim();
    return `- ${istTime(f.time)}: ${what}${f.url ? ` ([filing](${f.url}))` : ""}`;
  };
  return [...list.map(line), ""].join("\n");
}

async function home(): Promise<MarkdownPage> {
  const status = marketStatus();
  const levels = await settle(indexLevels(), []);
  return {
    status: 200,
    body:
      frontMatter(`${SITE_NAME}: ${TAGLINE}`, "/", DESCRIPTION) +
      [
        `# ${SITE_NAME}: ${TAGLINE}`,
        "",
        ABOUT,
        "",
        `${link(`Start with ${START_CASH}`, "/signup")} · ${link("Explore stocks", "/stocks")} · ${link("Top movers", "/stocks#movers")}`,
        "",
        "## What you can do",
        "",
        ...FEATURES.map((f) => `- ${f}`),
        "",
        `## The market right now`,
        "",
        `${status.label}. Read ${istTime(new Date().toISOString())}.`,
        "",
        indexTable(levels),
        "## Questions",
        "",
        ...FAQ.flatMap(([q, a]) => [`### ${q}`, "", a, ""]),
        "## Open source",
        "",
        `Foursight's code is on ${GITHUB_URL}. Built by h0i5 (${AUTHOR_URL}).`,
        "",
      ].join("\n"),
  };
}

async function stocksList(): Promise<MarkdownPage> {
  const all = allListings();
  return {
    status: 200,
    body:
      frontMatter("Explore NSE stocks", "/stocks", `All ${all.length.toLocaleString("en-IN")} NSE stocks you can practise trading on Foursight.`) +
      [
        "# Explore NSE stocks",
        "",
        `Foursight lists ${all.length.toLocaleString("en-IN")} NSE stocks. Each one has a page with its live price and chart, where you can practise buying and selling it with virtual money.`,
        "",
        `To find one by name, search: ${absolute("/.well-known/search?q=QUERY")}.`,
        "",
        "## Indices",
        "",
        ...INDICES.map((i) => `- ${link(i.name, `/indices/${i.slug}`)}`),
        "",
        "## Stocks",
        "",
        "| Symbol | Company |",
        "| --- | --- |",
        ...all.map((l) => `| [${l.symbol}](${absolute(`/stocks/${encodeURIComponent(l.symbol)}`)}) | ${l.name} |`),
        "",
      ].join("\n"),
  };
}

async function stock(raw: string): Promise<MarkdownPage> {
  const symbol = decodeURIComponent(raw).toUpperCase();
  const path = `/stocks/${encodeURIComponent(symbol)}`;
  const info = listing(symbol);
  if (!info) return notFound(path);
  const none = { available: false, quarters: [] as Holders[], filings: [] as Filing[] };
  const [q, year, owners, news, stats, results] = await Promise.all([
    quote(symbol).catch((e) => (e instanceof MarketError ? null : null)),
    settle(candles(symbol, "1Y"), []),
    settle(shareholding(symbol), none),
    settle(filings(symbol, 5), none),
    settle(companyData("company", symbol), {} as Record<string, unknown>),
    settle(companyData("financials", symbol), {} as Record<string, unknown>),
  ]);
  const hi = year.length ? Math.max(...year.map((c) => c.high)) : null;
  const lo = year.length ? Math.min(...year.map((c) => c.low)) : null;
  const title = `${info.name} (${symbol}) share price`;
  const lines = [
    `# ${info.name} (NSE: ${symbol})`,
    "",
    `${titleCase(info.fullName)} is listed on the National Stock Exchange of India under the symbol ${symbol}. On Foursight you can follow its live price and practise buying and selling it with virtual money.`,
    "",
    "## Price",
    "",
  ];
  if (q) {
    lines.push(
      `Last price **${rupees(q.price)}**, ${signed(q.change, "₹")} (${pct(q.changePct)}) today. Read ${istTime(q.asOf)}. ${marketStatus().label}.`,
      "",
      "| | |",
      "| --- | ---: |",
      `| Open | ${rupees(q.open)} |`,
      `| Day's high | ${rupees(q.high)} |`,
      `| Day's low | ${rupees(q.low)} |`,
      `| Previous close | ${rupees(q.prevClose)} |`,
      ...(q.volume !== null ? [`| Volume | ${q.volume.toLocaleString("en-IN")} |`] : []),
      ...(hi !== null && lo !== null ? [`| 52-week high | ${rupees(hi)} |`, `| 52-week low | ${rupees(lo)} |`] : []),
      ...(q.lowerCircuit !== null && q.upperCircuit !== null
        ? [`| Circuit limits | ${rupees(q.lowerCircuit)} to ${rupees(q.upperCircuit)} |`]
        : []),
      "",
    );
  } else {
    lines.push(unavailable("The price"));
  }
  const pledged = owners.quarters[0]?.encumbered;
  lines.push(
    "## Key stats",
    "",
    keyStats(stats, q?.price ?? null),
    "## Quarterly results",
    "",
    resultsTable(results),
    "## Who owns it",
    "",
    holdersTable(owners.quarters),
    ...(pledged ? [`Promoters have pledged or encumbered ${share(pledged)} of their own shares.`, ""] : []),
    "## Latest filings",
    "",
    filingList(news.filings),
  );
  lines.push(
    "## Practise trading it",
    "",
    `${link(`Trade ${symbol} with virtual money`, path)}. New accounts get ${START_CASH} of practice money: ${link("sign up free", "/signup")}.`,
    "",
    "_Prices are for practice and aren't investment advice._",
    "",
  );
  return { status: 200, body: frontMatter(title, path, `Live NSE price of ${info.name} (${symbol}) and paper trading on Foursight.`) + lines.join("\n") };
}

async function indexPage(slug: string): Promise<MarkdownPage> {
  const info = indexInfo(decodeURIComponent(slug));
  const path = `/indices/${slug}`;
  if (!info || info.slug !== decodeURIComponent(slug).toLowerCase()) return notFound(path);
  const levels = await settle(indexLevels(), []);
  const l = levels.find((x) => x.id === info.id);
  const lines = [`# ${info.name} (${info.full})`, "", `The ${info.full} index on the ${info.exchange}. Levels are in points.`, ""];
  if (l) {
    lines.push(
      `Level **${points(l.price)}**, ${signed(l.change)} (${pct(l.changePct)}) today. Read ${istTime(l.asOf)}.`,
      "",
      "| | |",
      "| --- | ---: |",
      `| Open | ${points(l.open)} |`,
      `| Day's high | ${points(l.high)} |`,
      `| Day's low | ${points(l.low)} |`,
      `| Previous close | ${points(l.prevClose)} |`,
      "",
    );
  } else lines.push(unavailable("The level"));
  if (info.etf) {
    lines.push(`You can't trade an index directly. To practise trading it, buy the ${link(info.etf, `/stocks/${info.etf}`)} ETF, which tracks it.`, "");
  }
  lines.push("## Other indices", "", ...INDICES.filter((i) => i.id !== info.id).map((i) => `- ${link(i.name, `/indices/${i.slug}`)}`), "");
  return { status: 200, body: frontMatter(`${info.name} today`, path, `Live ${info.full} level and day change.`) + lines.join("\n") };
}

async function topMovers(): Promise<MarkdownPage> {
  const [gainers, losers, volume] = await Promise.all([
    settle(movers("gainers", "large", 10), []),
    settle(movers("losers", "large", 10), []),
    settle(movers("volume", "large", 10), []),
  ]);
  return {
    status: 200,
    body:
      frontMatter("Top movers on the NSE today", "/stocks#movers", "Today's biggest large-cap gainers, losers and most-traded stocks on the NSE.") +
      [
        "# Top movers on the NSE today",
        "",
        `Large-cap stocks. ${marketStatus().label}. Read ${istTime(new Date().toISOString())}.`,
        "",
        "## Top gainers",
        "",
        moverTable(gainers),
        "## Top losers",
        "",
        moverTable(losers),
        "## Most traded",
        "",
        moverTable(volume),
      ].join("\n"),
  };
}

function simple(title: string, path: string, body: string): MarkdownPage {
  return { status: 200, body: frontMatter(title, path) + `# ${title}\n\n${body}\n` };
}

/** The Markdown version of a public page, by its path ("/", "/stocks/ITC"…). */
export async function markdownFor(segments: string[]): Promise<MarkdownPage> {
  const [a, b, ...rest] = segments.map((s) => s.replace(/\.md$/i, ""));
  const path = "/" + segments.join("/");
  if (rest.length) return notFound(path);
  if (!a || a === "index") return home();
  if (a === "stocks") return b ? stock(b) : stocksList();
  if (a === "indices" && b) return indexPage(b);
  if (b) return notFound(path);
  if (a === "topmovers") return topMovers();
  if (a === "signup")
    return simple("Sign up", "/signup", `Open a free Foursight account to practise trading NSE stocks. You get ${START_CASH} of virtual money. Sign up with Google or a username and password at ${absolute("/signup")}. No card or payment is needed.`);
  if (a === "login") return simple("Sign in", "/login", `Sign in to Foursight at ${absolute("/login")} with Google or your username and password.`);
  if (a === "credits")
    return simple("Credits", "/credits", `Foursight is open source (${GITHUB_URL}) and built by h0i5 (${AUTHOR_URL}). Charts by TradingView Lightweight Charts, used under the Apache 2.0 licence. Prices come from NSE market data. Foursight is for practice only and uses virtual money.`);
  return notFound(path);
}

/** A rough token count, for the x-markdown-tokens header (about 4 characters a token). */
export const tokenEstimate = (s: string) => Math.ceil(s.length / 4);
