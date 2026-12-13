"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Hold } from "@/app/components/ds/Hold";
import { Skeleton } from "@/app/components/ds/Skeleton";
import { Segmented } from "@/app/components/ds/Segmented";
import { Button, buttonClass } from "@/app/components/ds/Button";
import { toast } from "@/app/components/ds/Toast";
import { CopyButton } from "@/app/agents/CopyButton";
import {
  createApiKey,
  disconnectApp,
  errorMessage,
  getConnections,
  revokeApiKey,
  setAppTrades,
  type AppTrades,
  type ConnectedApp,
  type Connections as Data,
  type Scope,
} from "@/app/lib/api";
import { cn } from "@/app/lib/utils";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const access = (scopes: Scope[]) => (scopes.includes("trade") ? "Read and trade" : "Read only");

const rowClass = "flex items-center justify-between gap-4 min-h-[76px] py-3";

function Line({ title, sub, children }: { title: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className={rowClass}>
      <div className="min-w-0">
        <p className="text-[15px] font-medium truncate">{title}</p>
        {sub != null && <p className="text-sm text-muted-foreground truncate">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

/** A button that asks once more before it acts. */
function SureButton({ label, onConfirm }: { label: string; onConfirm: () => Promise<void> }) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <Button
      size="sm"
      variant={armed ? "danger" : "secondary"}
      disabled={busy}
      onClick={async () => {
        if (!armed) return setArmed(true);
        setBusy(true);
        try {
          await onConfirm();
        } finally {
          setBusy(false);
          setArmed(false);
        }
      }}
    >
      <span className="grid">
        <span className={cn("col-start-1 row-start-1", armed && "invisible")}>{label}</span>
        <span className={cn("col-start-1 row-start-1", !armed && "invisible")}>Confirm</span>
      </span>
    </Button>
  );
}

function NewKey({ onMade, onCancel }: { onMade: (key: string) => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  const [scope, setScope] = useState<Scope>("read");
  const [busy, setBusy] = useState(false);
  async function make(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const k = await createApiKey(name.trim() || "My key", scope);
      onMade(k.key);
    } catch (err) {
      toast.error({ title: errorMessage(err, "That key wasn't made. Try again.") });
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={make} className="py-4 space-y-3">
      <label htmlFor="key-name" className="text-[15px] font-medium">
        Name
      </label>
      <input
        id="key-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={40}
        placeholder="Backtest script"
        className="w-full h-12 rounded-full bg-muted px-5 text-[15px] outline-none placeholder:text-muted-foreground focus:bg-background focus:ring-2 focus:ring-brand/40 transition"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          look="solid"
          label="Access"
          value={scope}
          onChange={setScope}
          options={[
            { value: "read", label: "Read only" },
            { value: "trade", label: "Read and trade" },
          ]}
        />
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={busy}>
            Make key
          </Button>
        </div>
      </div>
    </form>
  );
}

const TRADES_HELP: Record<AppTrades, string> = {
  autopilot: "Places orders without asking you",
  confirm: "Asks you in its own chat before each order",
};

/** Autopilot or Confirm in chat for one app. The switch moving is the confirmation; only a failure gets a toast. */
function Trades({ app, onChange }: { app: ConnectedApp & { trades: AppTrades }; onChange: (t: AppTrades) => void }) {
  const pick = async (next: AppTrades) => {
    if (next === app.trades) return;
    const before = app.trades;
    onChange(next);
    try {
      await setAppTrades(app.id, next);
    } catch (err) {
      onChange(before);
      toast.error({ title: "That didn't save", description: errorMessage(err, "Try again in a moment") });
    }
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pb-4 -mt-1">
      {/* Both lines take the same space, so switching never moves the row. */}
      <p className="grid text-sm text-muted-foreground">
        {(Object.keys(TRADES_HELP) as AppTrades[]).map((t) => (
          <span key={t} className={cn("col-start-1 row-start-1", t !== app.trades && "invisible")} aria-hidden={t !== app.trades}>
            {TRADES_HELP[t]}
          </span>
        ))}
      </p>
      <Segmented
        look="solid"
        label={`How ${app.name} places orders`}
        value={app.trades}
        onChange={pick}
        options={[
          { value: "autopilot", label: "Autopilot" },
          { value: "confirm", label: <span className="whitespace-nowrap">Confirm in chat</span> },
        ]}
      />
    </div>
  );
}

/** Settings > Apps and agents: apps signed in over MCP, and personal API keys. */
export function Connections() {
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [making, setMaking] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);

  const load = () =>
    getConnections()
      .then((d) => {
        setData(d);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  useEffect(() => {
    load();
  }, []);

  const fallback = (
    <div className="divide-y divide-border" aria-hidden>
      {[0, 1].map((i) => (
        <div key={i} className={rowClass}>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-3.5 w-44" />
          </div>
          <Skeleton className="h-9 w-24" />
        </div>
      ))}
    </div>
  );

  return (
    <section id="connections" className="scroll-mt-24">
      <h2 className="font-display text-xl font-semibold tracking-tight mb-1">Apps and agents</h2>
      <Hold id="connections" ready={!!data || failed} fallback={fallback}>
        {failed && !data ? (
          <Line title="Connected apps" sub="These didn't load.">
            <Button size="sm" variant="secondary" onClick={load}>
              Try again
            </Button>
          </Line>
        ) : data ? (
          <div className="divide-y divide-border">
            {data.apps.length === 0 ? (
              <Line title="Connected apps" sub="None yet">
                <Link href="/agents" className={buttonClass("secondary", "sm")}>
                  Connect one
                </Link>
              </Line>
            ) : (
              data.apps.map((a) => (
                <div key={a.id}>
                  <Line title={a.name} sub={`${access(a.scopes)} · since ${day(a.connectedAt)}`}>
                    <SureButton
                      label="Disconnect"
                      onConfirm={async () => {
                        try {
                          await disconnectApp(a.id);
                          toast.success({ title: `${a.name} disconnected` });
                          await load();
                        } catch (err) {
                          toast.error({ title: errorMessage(err, "That didn't work. Try again.") });
                        }
                      }}
                    />
                  </Line>
                  {a.trades && a.scopes.includes("trade") && (
                    <Trades
                      app={{ ...a, trades: a.trades }}
                      onChange={(t) => setData((d) => d && { ...d, apps: d.apps.map((x) => (x.id === a.id ? { ...x, trades: t } : x)) })}
                    />
                  )}
                </div>
              ))
            )}

            {data.keys.map((k) => (
              <Line
                key={k.id}
                title={k.name}
                sub={`${k.prefix}… · ${access(k.scopes)} · ${k.lastUsedAt ? `used ${day(k.lastUsedAt)}` : "not used yet"}`}
              >
                <SureButton
                  label="Turn off"
                  onConfirm={async () => {
                    try {
                      await revokeApiKey(k.id);
                      toast.success({ title: "Key turned off" });
                      await load();
                    } catch (err) {
                      toast.error({ title: errorMessage(err, "That didn't work. Try again.") });
                    }
                  }}
                />
              </Line>
            ))}

            {fresh ? (
              <div className="py-4 space-y-3">
                <p className="text-[15px] font-medium">Your new key</p>
                <div className="flex items-center gap-2 rounded-full bg-muted py-1.5 pl-5 pr-1.5">
                  <code className="min-w-0 flex-1 truncate font-mono text-[13px]">{fresh}</code>
                  <CopyButton text={fresh} />
                </div>
                <p className="text-sm text-muted-foreground">Copy it now. It won&apos;t be shown again.</p>
                <Button size="sm" variant="secondary" onClick={() => setFresh(null)}>
                  Done
                </Button>
              </div>
            ) : making ? (
              <NewKey
                onCancel={() => setMaking(false)}
                onMade={async (key) => {
                  setMaking(false);
                  setFresh(key);
                  await load();
                }}
              />
            ) : (
              <Line title="API keys" sub={`For scripts and apps without MCP. Up to ${data.limits.keys}.`}>
                <Button size="sm" variant="secondary" disabled={data.keys.length >= data.limits.keys} onClick={() => setMaking(true)}>
                  Make a key
                </Button>
              </Line>
            )}
          </div>
        ) : null}
      </Hold>
    </section>
  );
}
