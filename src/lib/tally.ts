import type { Item, Plan } from "../engine/classify.ts";
import { type AccountState, BASE_RESERVE, minimumBalance } from "../engine/types.ts";

export type Cell = "base" | "free" | "keep" | "held";

/**
 * The account's reserve as cells of 0.5 XLM: two base reserves every account keeps, then one per
 * entry. Cells an item would free are "free" while it's chosen.
 */
export function cells(state: AccountState, plan: Plan, on: Set<string>): Cell[] {
  const total = Number(minimumBalance(state) / BASE_RESERVE);
  const out: Cell[] = ["base", "base"];
  const push = (kind: Cell, n: number) => {
    for (let i = 0; i < n && out.length < total; i++) out.push(kind);
  };
  const freeing = plan.items.filter((i) => i.frees > 0n);
  push("free", freeing.filter((i) => on.has(i.id)).reduce((n, i) => n + Number(i.frees / BASE_RESERVE), 0));
  push("keep", freeing.filter((i) => !on.has(i.id)).reduce((n, i) => n + Number(i.frees / BASE_RESERVE), 0));
  push("held", plan.held.reduce((n, h) => n + Number(h.locked / BASE_RESERVE), 0));
  push("keep", total - out.length);
  return out;
}

export interface Totals {
  balance: bigint;
  spendable: bigint;
  /** Reserve the chosen items free, net of trustlines claims add. */
  frees: bigint;
  /** XLM arriving from sales and claims. */
  gains: bigint;
  /** Other tokens arriving, by code. */
  tokens: { code: string; amount: bigint }[];
  chosen: Item[];
}

export function totals(state: AccountState, plan: Plan, on: Set<string>): Totals {
  const chosen = plan.items.filter((i) => on.has(i.id));
  const tokens = new Map<string, bigint>();
  let gains = 0n;
  for (const i of chosen) {
    if (!i.gain) continue;
    if (i.gain.asset === "native") gains += i.gain.amount;
    else tokens.set(i.gain.asset.code, (tokens.get(i.gain.asset.code) ?? 0n) + i.gain.amount);
  }
  const spendable = state.xlm - minimumBalance(state);
  return {
    balance: state.xlm,
    spendable: spendable > 0n ? spendable : 0n,
    frees: chosen.reduce((n, i) => n + i.frees, 0n),
    gains,
    tokens: [...tokens].map(([code, amount]) => ({ code, amount })),
    chosen,
  };
}
