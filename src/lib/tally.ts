import type { Item, Plan } from "../engine/classify.ts";
import { type AccountState, BASE_RESERVE, minimumBalance } from "../engine/types.ts";

export type Cell = "base" | "free" | "keep" | "held";

export interface Square {
  cell: Cell;
  /** The item this square belongs to, if Molt can remove it. */
  item?: Item;
  label: string;
  reason: string;
}

/**
 * The account's reserve as squares of 0.5 XLM, in the order the review lists them: two base reserves
 * every account keeps, one per square each item would free, then what Molt leaves alone.
 */
export function squares(state: AccountState, plan: Plan, on: Set<string>): Square[] {
  const total = Number(minimumBalance(state) / BASE_RESERVE);
  const base = { cell: "base" as const, label: "Base reserve", reason: "Part of the 1 XLM every account keeps" };
  const out: Square[] = [base, base];
  const push = (sq: Square, n: number) => {
    for (let i = 0; i < n && out.length < total; i++) out.push(sq);
  };
  for (const item of plan.items)
    if (item.frees > 0n) push({ cell: on.has(item.id) ? "free" : "keep", item, label: item.label, reason: item.reason }, Number(item.frees / BASE_RESERVE));
  for (const h of plan.held) push({ cell: "held", label: h.label, reason: h.reason }, Number(h.locked / BASE_RESERVE));
  push({ cell: "keep", label: "In use", reason: "An entry Molt leaves as it is" }, total - out.length);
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

/** How many columns a map of n squares gets. */
export const mapColumns = (n: number) => (n <= 120 ? 15 : n <= 300 ? 20 : n <= 700 ? 30 : n <= 1500 ? 45 : 60);
