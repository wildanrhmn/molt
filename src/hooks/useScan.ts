import { useEffect, useState } from "react";
import { AccountMissing, type Loaded, loadAccount } from "../engine/account.ts";
import { type Plan, classify } from "../engine/classify.ts";
import { loadFlagged } from "../engine/flagged.ts";
import { accountExists, sellQuote } from "../engine/market.ts";
import type { Network } from "../engine/network.ts";

export interface ScanResult extends Loaded {
  plan: Plan;
  flaggedAsOf: string;
  at: number;
}

export type ScanStatus =
  | { phase: "reading" }
  | { phase: "checking"; done: number; total: number }
  | { phase: "ready"; result: ScanResult }
  | { phase: "error"; message: string };

export function useScan(net: Network, address: string, attempt = 0) {
  const [status, setStatus] = useState<ScanStatus>({ phase: "reading" });

  useEffect(() => {
    let live = true;
    const set = (s: ScanStatus) => live && setStatus(s);
    set({ phase: "reading" });

    (async () => {
      const [loaded, flagged] = await Promise.all([loadAccount(net, address), loadFlagged()]);
      const lines = loaded.state.trustlines.filter((t) => !flagged.accounts.has(t.asset.issuer));
      const total = new Set(lines.map((t) => t.asset.issuer)).size + lines.length + loaded.state.incoming.length;
      let done = 0;
      const tick = <T,>(p: Promise<T>) =>
        p.finally(() => set({ phase: "checking", done: Math.min(++done, total), total }));
      set({ phase: "checking", done, total });

      const plan = await classify(loaded.state, {
        flagged: (i) => flagged.accounts.has(i),
        issuerExists: (i) => tick(accountExists(net, i)),
        quote: (a, n) => tick(sellQuote(net, a, n)),
        now: Math.floor(Date.now() / 1000),
      });
      set({ phase: "ready", result: { ...loaded, plan, flaggedAsOf: flagged.asOf, at: Date.now() } });
    })().catch((e: unknown) => {
      console.error(e);
      set({
        phase: "error",
        message:
          e instanceof AccountMissing
            ? "There's no account at this address. It was never funded, or it has been closed."
            : "Couldn't finish reading this account from the network. Try again in a moment.",
      });
    });

    return () => {
      live = false;
    };
  }, [net, address, attempt]);

  return status;
}
