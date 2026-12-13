import { AppChip, AppTile } from "@/app/components/agents/AppTile";
import { appNamed } from "@/app/lib/agent/apps";

const claude = appNamed("Claude")!;
const cursor = appNamed("Cursor")!;

const line = "shadow-[0_0_0_1px_rgb(var(--border))]";

/** You pick what an app may do when it signs in. */
function ApproveStage() {
  return (
    <div className="brand-panel flex h-full items-center justify-center p-4">
      <div className="w-full max-w-[220px] rounded-2xl bg-background p-2 shadow-[0_18px_40px_-16px_rgb(0_0_0/0.45)]">
        <p className="px-1.5 pt-1.5 text-[12px] font-semibold">What can it do?</p>
        <div className="mt-2 flex rounded-full bg-muted p-1 text-center text-[11px] font-medium whitespace-nowrap">
          <span className="flex-auto rounded-full px-2 py-1 text-muted-foreground">Read only</span>
          <span className="flex-auto rounded-full bg-background px-2 py-1 shadow-sm">Read and trade</span>
        </div>
        <span className="mt-1.5 block rounded-lg bg-brand py-1.5 text-center text-[12px] font-medium text-brand-foreground">Allow</span>
      </div>
    </div>
  );
}

/** Each order says who placed it. */
function WhoStage() {
  const rows: [string, string, React.ReactNode][] = [
    ["Bought 5 TCS", "10:42 AM", <AppChip key="c" app={claude} />],
    ["Sold 2 INFY", "Yesterday", <span key="y" className="rounded-full bg-muted px-2 py-0.5 font-semibold text-foreground">You</span>],
  ];
  return (
    <div className="stage-dots flex h-full items-center justify-center p-4">
      <ul className={`w-full max-w-[240px] divide-y divide-border rounded-2xl bg-background px-3 text-[12px] ${line}`}>
        {rows.map(([what, when, who]) => (
          <li key={what} className="flex items-center justify-between gap-2 py-2.5">
            <span>
              <span className="block font-semibold">{what}</span>
              <span className="block text-[11px] text-muted-foreground">{when}</span>
            </span>
            <span className="text-[11px]">{who}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One switch turns an app off. */
function OffStage() {
  const rows: [typeof claude, string, boolean][] = [
    [claude, "Read and trade", true],
    [cursor, "Read only", false],
  ];
  return (
    <div className="stage-dots flex h-full items-center justify-center p-4">
      <ul className={`w-full max-w-[240px] divide-y divide-border rounded-2xl bg-background px-3 ${line}`}>
        {rows.map(([a, access, on]) => (
          <li key={a.name} className="flex items-center gap-2.5 py-2.5">
            <AppTile app={a} size={26} />
            <span className="min-w-0 flex-1 text-[12px]">
              <span className="block font-semibold">{a.name}</span>
              <span className="block text-[11px] text-muted-foreground">{on ? access : "Turned off"}</span>
            </span>
            <span className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 ${on ? "justify-end bg-brand" : "justify-start bg-muted-foreground/30"}`}>
              <span className="size-4 rounded-full bg-white shadow-sm" />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const CARDS: [() => React.ReactElement, string, string][] = [
  [ApproveStage, "You approve it", "Each app signs in on Foursight. You choose read only, or read and trade."],
  [WhoStage, "You can tell who traded", "Orders an app places carry its name in your order history."],
  [OffStage, "You can turn it off", "Disconnect an app or a key in Settings and it stops at once."],
];

/** What keeps you in charge, each with a small picture of it. */
export function TrustCards() {
  return (
    <ul className="grid gap-4 text-left md:grid-cols-3">
      {CARDS.map(([Stage, title, text]) => (
        <li key={title} className="flex flex-col overflow-hidden rounded-3xl bg-muted/60 p-2">
          <div aria-hidden className="h-[168px] overflow-hidden rounded-2xl bg-muted">
            <Stage />
          </div>
          <div className="p-4">
            <h3 className="font-semibold">{title}</h3>
            <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
