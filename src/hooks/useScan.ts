import { StrKey } from "@stellar/stellar-sdk";
import { useEffect, useState } from "react";
import { AccountMissing, type Loaded, loadAccount } from "../engine/account.ts";
import { type Plan, classify } from "../engine/classify.ts";
import { loadFlagged } from "../engine/flagged.ts";
import { accountExists, reach, sellQuote } from "../engine/market.ts";
import type { Network } from "../engine/network.ts";

export interface ScanResult extends Loaded {
  plan: Plan;
  /** Tokens still being checked; 0 once the scan is complete. */
  pending: number;
  flaggedAsOf: string;
  at: number;
}

export type ScanStatus =
  | { phase: "reading" }
  | { phase: "ready"; result: ScanResult }
  | { phase: "error"; message: string; retry: boolean };

export function useScan(net: Network, address: string, attempt = 0) {
  const scan = `${net.name}:${address}:${attempt}`;
  const [stored, setStored] = useState<{ scan: string; status: ScanStatus } | null>(null);

  useEffect(() => {
    const setStatus = (status: ScanStatus) => setStored({ scan, status });
    if (!StrKey.isValidEd25519PublicKey(address)) {
      setStatus({ phase: "error", retry: false, message: "That isn't a Stellar address. They start with G and are 56 characters long." });
      return;
    }
    const abort = new AbortController();
    const { signal } = abort;
    const at = Date.now();
    let frame = 0;
    let latest: ScanResult | null = null;
    // Hundreds of tokens can report within a second; render at most once a frame.
    const show = (r: ScanResult) => {
      latest = r;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!signal.aborted && latest) setStatus({ phase: "ready", result: latest });
      });
    };
    (async () => {
      const [loaded, flagged] = await Promise.all([loadAccount(net, address, 2000, signal), loadFlagged()]);
      const base = { ...loaded, flaggedAsOf: flagged.asOf, at };
      const plan = await classify(
        loaded.state,
        {
          flagged: (i) => flagged.accounts.has(i),
          issuerExists: (i) => accountExists(net, i, signal),
          quote: (a, n) => sellQuote(net, a, n, signal),
          reach: (assets) => reach(net, assets, undefined, signal),
          now: Math.floor(Date.now() / 1000),
        },
        (partial, pending) => show({ ...base, plan: partial, pending: Math.max(pending, 1) }),
      );
      show({ ...base, plan, pending: 0 });
    })().catch((e: unknown) => {
      if (signal.aborted) return;
      console.error(e);
      setStatus({
        phase: "error",
        retry: true,
        message:
          e instanceof AccountMissing
            ? `There's no account at this address on ${net.name}. It was never funded there, or it has been closed.`
            : "Couldn't finish reading this account from the network. Try again in a moment.",
      });
    });

    return () => {
      abort.abort();
      cancelAnimationFrame(frame);
    };
  }, [net, address, attempt, scan]);

  return stored?.scan === scan ? stored.status : ({ phase: "reading" } as const);
}
