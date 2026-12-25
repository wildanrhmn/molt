import type { Network } from "./network.ts";
import { type AssetRef, fromStroops, toStroops } from "./types.ts";

export interface Quote {
  xlm: bigint;
  path: AssetRef[];
}

const assetType = (code: string) => (code.length <= 4 ? "credit_alphanum4" : "credit_alphanum12");

/** Best XLM a sale of `amount` would bring on the DEX and AMMs right now, or null if nothing buys it. */
export async function sellQuote(net: Network, asset: AssetRef, amount: bigint): Promise<Quote | null> {
  const q = new URLSearchParams({
    source_asset_type: assetType(asset.code),
    source_asset_code: asset.code,
    source_asset_issuer: asset.issuer,
    source_amount: fromStroops(amount),
    destination_assets: "native",
  });
  const res = await fetch(`${net.horizon}/paths/strict-send?${q}`);
  if (res.status === 400) return null;
  if (!res.ok) throw new Error(`Horizon ${res.status} quoting ${asset.code}`);
  const body = (await res.json()) as {
    _embedded: {
      records: {
        destination_amount: string;
        path: { asset_type: string; asset_code?: string; asset_issuer?: string }[];
      }[];
    };
  };
  let best: Quote | null = null;
  for (const r of body._embedded.records) {
    const xlm = toStroops(r.destination_amount);
    if (best && xlm <= best.xlm) continue;
    // A hop through XLM itself shows up as native; stellar-sdk wants only the credit assets.
    const path = r.path
      .filter((p) => p.asset_type !== "native")
      .map((p) => ({ code: p.asset_code!, issuer: p.asset_issuer! }));
    if (path.length !== r.path.length) continue;
    best = { xlm, path };
  }
  return best;
}

export async function accountExists(net: Network, address: string): Promise<boolean> {
  const res = await fetch(`${net.horizon}/accounts/${address}`);
  if (res.status === 404) return false;
  if (!res.ok) throw new Error(`Horizon ${res.status} reading ${address}`);
  return true;
}

/** Runs `fn` over `items` with at most `n` in flight, keeping order. */
export async function pool<T, R>(items: T[], n: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
  return out;
}
