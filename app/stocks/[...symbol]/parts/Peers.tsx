"use client";
import { useEffect, useState } from "react";
import { getPeers, getQuotes, type WatchItem } from "@/app/lib/api";
import { Section } from "@/app/components/ds/Section";
import { StockRow } from "@/app/components/ds/StockRow";
import { RowSkeleton } from "@/app/components/ds/Skeleton";

/** Peers shown at most, and the rows the skeleton shows: the server sends up to six. */
const PEERS = 6;

type Peer = { symbol: string; name: string } & Partial<WatchItem>;
type State = { group: string | null; peers: Peer[] } | null;

/** A stock's peers with their live prices, fetched once per symbol. Drawn once both have come. */
export function usePeers(symbol: string) {
  const [state, setState] = useState<State>(null);
  useEffect(() => {
    if (!symbol) return;
    let live = true;
    getPeers(symbol)
      .then(async (d) => {
        const peers = d.available ? d.peers.filter((p) => p.symbol !== symbol).slice(0, PEERS) : [];
        if (!peers.length) return { group: null, peers: [] };
        // Without prices the rows still show; they just have no price on the right.
        const quotes = await getQuotes(peers.map((p) => p.symbol)).catch(() => ({}) as Record<string, WatchItem>);
        return { group: d.group, peers: peers.map((p) => ({ ...quotes[p.symbol], ...p })) };
      })
      .catch(() => ({ group: null, peers: [] }))
      .then((d) => live && setState(d));
    return () => {
      live = false;
    };
  }, [symbol]);
  return state;
}

/**
 * Companies like this one, biggest first, each a row to its own page. Last in Overview, so
 * however many it turns out to have, only the footer moves. Left out when there are none.
 */
export function Peers({ state }: { state: State }) {
  if (!state) {
    return (
      <Section title="Peers">
        <RowSkeleton rows={PEERS} />
      </Section>
    );
  }
  if (!state.peers.length) return null;
  return (
    <Section title="Peers" aside={state.group ? <span className="min-w-0 truncate text-sm text-muted-foreground">{state.group}</span> : undefined}>
      <div>
        {state.peers.map((p) => (
          <StockRow key={p.symbol} symbol={p.symbol} name={p.name} ltp={p.ltp} change={p.change} changePct={p.changePct} />
        ))}
      </div>
    </Section>
  );
}
