// Preview only (branch readme-shots/shareholding-pie, never merged).
import { wrap } from "@/app/components/ds/Section";
import { cn } from "@/app/lib/utils";
import { Avatar } from "@/app/components/ds/Avatar";
import { Tabs } from "./Tabs";
import { Callouts, FundsRing, HalfRing, Pie, Ring } from "../Styles";
import { Now } from "./Now";

const STYLES: Record<string, [string, React.ReactNode]> = {
  now: ["Today: stacked bar", <Now key="now" />],
  a: ["A. Ring", <Ring key="a" />],
  b: ["B. Callouts", <Callouts key="b" />],
  c: ["C. Half ring", <HalfRing key="c" />],
  d: ["D. Pie", <Pie key="d" />],
  e: ["E. Ring with funds", <FundsRing key="e" />],
};

export function generateStaticParams() {
  return Object.keys(STYLES).map((style) => ({ style }));
}

export default async function Page({ params }: { params: Promise<{ style: string }> }) {
  const { style } = await params;
  const [title, body] = STYLES[style] ?? STYLES.a;
  return (
    <div className={cn(wrap, "pt-6 md:pt-10 lg:pb-12")}>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-x-16 gap-y-12">
        <div className="min-w-0">
          <p className="mb-4 text-sm font-medium text-brand">Preview · {title}</p>
          <div className="flex items-center gap-3">
            <Avatar symbol="RELIANCE" name="Reliance Industries" size={44} />
            <div>
              <h1 className="font-display text-2xl font-semibold tracking-tight">Reliance Industries</h1>
              <p className="text-sm text-muted-foreground">RELIANCE · NSE</p>
            </div>
          </div>
          <div className="mt-10">
            <Tabs />
            <div className="mt-6">{body}</div>
          </div>
        </div>
        <aside className="hidden lg:block" />
      </div>
    </div>
  );
}
