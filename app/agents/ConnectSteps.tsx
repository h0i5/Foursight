"use client";
import { useState } from "react";
import { Segmented } from "@/app/components/ds/Segmented";
import type { ClientId } from "@/app/lib/agent/connect";
import { CopyButton } from "./CopyButton";

type Client = { id: ClientId; name: string; steps: string[]; code?: string };

/** The server address, then the steps for the app picked. */
export function ConnectSteps({ url, clients }: { url: string; clients: Client[] }) {
  const [id, setId] = useState<ClientId>(clients[0].id);
  const c = clients.find((x) => x.id === id) ?? clients[0];
  // Every app's steps take the same room, so switching never moves the page below.
  const most = Math.max(...clients.map((x) => x.steps.length));
  return (
    <div className="text-left">
      <div className="flex items-center gap-2 rounded-full border border-border bg-background py-1.5 pl-5 pr-1.5">
        <code className="min-w-0 flex-1 truncate font-mono text-[13px]">{url}</code>
        <CopyButton text={url} />
      </div>
      <div className="mt-8 flex justify-center overflow-x-auto no-scrollbar">
        <Segmented label="App" options={clients.map((x) => ({ value: x.id, label: x.name }))} value={id} onChange={setId} />
      </div>
      <div className="mt-6 grid">
        {clients.map((x) => (
          <div key={x.id} className={x.id === c.id ? "col-start-1 row-start-1" : "invisible col-start-1 row-start-1"} aria-hidden={x.id !== c.id}>
            <ol className="space-y-3">
              {x.steps.map((s, i) => (
                <li key={i} className="flex gap-3 text-[15px] leading-relaxed">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold tabular-nums">{i + 1}</span>
                  <span className="text-muted-foreground">{s}</span>
                </li>
              ))}
              {Array.from({ length: most - x.steps.length }, (_, i) => (
                <li key={`pad${i}`} className="invisible h-6" aria-hidden />
              ))}
            </ol>
            {x.code ? (
              <div className="relative mt-5 rounded-2xl bg-muted">
                <pre className="overflow-x-auto px-4 py-3.5 pr-24 font-mono text-[12.5px] leading-5">{x.code}</pre>
                <CopyButton text={x.code} className="absolute right-2 top-2" />
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
