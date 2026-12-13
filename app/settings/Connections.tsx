"use client";
import { useEffect, useState } from "react";
import { track } from "@/app/lib/analytics";
import Link from "next/link";
import { Hold } from "@/app/components/ds/Hold";
import { Sheet } from "@/app/components/ds/Sheet";
import { AppTile } from "@/app/components/agents/AppTile";
import { appForDomain } from "@/app/lib/agent/apps";
import { Group, Row, ROW } from "./Rows";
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

/** A button that asks once more before it acts. */
function SureButton({ label, onConfirm, className }: { label: string; onConfirm: () => Promise<void>; className?: string }) {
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
      className={className}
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
      track("api-key-create", { scope });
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
  autopilot: "Places orders without asking",
  confirm: "Asks in its chat before each order",
};

/** Autopilot or Confirm in chat for one app. The switch moving is the confirmation; only a failure gets a toast. */
function Trades({ app, onChange }: { app: ConnectedApp & { trades: AppTrades }; onChange: (t: AppTrades) => void }) {
  const pick = async (next: AppTrades) => {
    if (next === app.trades) return;
    const before = app.trades;
    onChange(next);
    try {
      await setAppTrades(app.id, next);
      track("app-trades", { mode: next });
    } catch (err) {
      onChange(before);
      toast.error({ title: "That didn't save", description: errorMessage(err, "Try again in a moment") });
    }
  };
  return (
    <div className="space-y-3">
      <p className="text-[15px] font-medium">When it places an order</p>
      <Segmented
        look="solid"
        fill="phone"
        label={`How ${app.name} places orders`}
        value={app.trades}
        onChange={pick}
        options={[
          { value: "autopilot", label: "Autopilot" },
          { value: "confirm", label: <span className="whitespace-nowrap">Confirm in chat</span> },
        ]}
      />
      {/* Both lines take the same space, so switching never moves the sheet. */}
      <p className="grid text-sm text-muted-foreground">
        {(Object.keys(TRADES_HELP) as AppTrades[]).map((t) => (
          <span key={t} className={cn("col-start-1 row-start-1", t !== app.trades && "invisible")} aria-hidden={t !== app.trades}>
            {TRADES_HELP[t]}.
          </span>
        ))}
      </p>
    </div>
  );
}

const TRADES_VALUE: Record<AppTrades, string> = { autopilot: "Autopilot", confirm: "Confirm in chat" };

function Tile({ app }: { app: ConnectedApp }) {
  const known = appForDomain(app.domain);
  if (known) return <AppTile app={known} size={32} />;
  return (
    <span aria-hidden className="app-tile grid size-8 shrink-0 place-items-center rounded-[9px] font-display text-sm font-semibold">
      {app.name.slice(0, 1).toUpperCase()}
    </span>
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

  const [open, setOpen] = useState<string | null>(null);
  const [keysOpen, setKeysOpen] = useState(false);
  const app = data?.apps.find((x) => x.id === open);
  const trades = (a: ConnectedApp) => (a.scopes.includes("trade") ? (a.trades ? TRADES_VALUE[a.trades] : "Read and trade") : "Read only");

  const fallback = (
    <div className="divide-y divide-border" aria-hidden>
      {[0, 1].map((i) => (
        <div key={i} className={cn("flex items-center justify-between gap-3", ROW)}>
          <div className="flex items-center gap-3">
            <Skeleton className="size-8" />
            <Skeleton className="h-3.5 w-24" />
          </div>
          <Skeleton className="h-3.5 w-20" />
        </div>
      ))}
    </div>
  );

  return (
    <Group title="Apps and agents" id="connections">
      <Hold id="connections" ready={!!data || failed} fallback={fallback}>
        {failed && !data ? (
          <Row label="Connected apps" value="Didn't load">
            <Button size="sm" variant="secondary" onClick={load}>
              Try again
            </Button>
          </Row>
        ) : data ? (
          <div className="divide-y divide-border">
            {data.apps.length === 0 ? (
              <Row label="Connected apps" value="None yet">
                <Link href="/agents" className={buttonClass("secondary", "sm")}>
                  Connect one
                </Link>
              </Row>
            ) : (
              data.apps.map((a) => <Row key={a.id} icon={<Tile app={a} />} label={a.name} value={trades(a)} onClick={() => setOpen(a.id)} />)
            )}
            <Row label="API keys" value={`${data.keys.length} of ${data.limits.keys}`} onClick={() => setKeysOpen(true)} />
          </div>
        ) : null}
      </Hold>

      <Sheet open={!!app} onClose={() => setOpen(null)} title={app?.name}>
        {app && (
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <Tile app={app} />
              <p className="text-sm text-muted-foreground">
                {access(app.scopes)} · since {day(app.connectedAt)}
              </p>
            </div>
            {app.trades && app.scopes.includes("trade") && (
              <Trades
                app={{ ...app, trades: app.trades }}
                onChange={(t) => setData((d) => d && { ...d, apps: d.apps.map((x) => (x.id === app.id ? { ...x, trades: t } : x)) })}
              />
            )}
            <SureButton
              label={`Disconnect ${app.name}`}
              className="w-full h-11 text-sm"
              onConfirm={async () => {
                try {
                  await disconnectApp(app.id);
                  track("app-disconnect");
                  toast.success({ title: `${app.name} disconnected` });
                  setOpen(null);
                  await load();
                } catch (err) {
                  toast.error({ title: errorMessage(err, "That didn't work. Try again.") });
                }
              }}
            />
          </div>
        )}
      </Sheet>

      <Sheet
        open={keysOpen}
        onClose={() => {
          setKeysOpen(false);
          setMaking(false);
          setFresh(null);
        }}
        title="API keys"
      >
        {data && (
          <div>
            <div className="divide-y divide-border">
              {data.keys.map((k) => (
                <div key={k.id} className={cn("flex items-center justify-between gap-4", ROW)}>
                  <div className="min-w-0">
                    <p className="text-[15px] font-medium truncate">{k.name}</p>
                    <p className="text-sm text-muted-foreground truncate">
                      {k.prefix}… · {access(k.scopes)} · {k.lastUsedAt ? `used ${day(k.lastUsedAt)}` : "not used yet"}
                    </p>
                  </div>
                  <SureButton
                    label="Turn off"
                    onConfirm={async () => {
                      try {
                        await revokeApiKey(k.id);
                        track("api-key-revoke");
                        toast.success({ title: "Key turned off" });
                        await load();
                      } catch (err) {
                        toast.error({ title: errorMessage(err, "That didn't work. Try again.") });
                      }
                    }}
                  />
                </div>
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
                <div className="pt-4">
                  <Button className="w-full" variant="secondary" disabled={data.keys.length >= data.limits.keys} onClick={() => setMaking(true)}>
                    Make a key
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </Sheet>
    </Group>
  );
}
