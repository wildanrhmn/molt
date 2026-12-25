import type { Network } from "./network.ts";
import {
  type AccountState,
  type AnyAsset,
  type AssetRef,
  type ClaimableBalance,
  type Offer,
  type Predicate,
  toStroops,
} from "./types.ts";

interface HBalance {
  asset_type: string;
  asset_code?: string;
  asset_issuer?: string;
  balance: string;
  buying_liabilities?: string;
  selling_liabilities?: string;
  is_authorized?: boolean;
  sponsor?: string;
}

export interface HAccount {
  id: string;
  subentry_count: number;
  num_sponsoring?: number;
  num_sponsored?: number;
  balances: HBalance[];
  data?: Record<string, string>;
  data_attr?: Record<string, { value: string; sponsor?: string }>;
}

export interface HClaimable {
  id: string;
  asset: string;
  amount: string;
  sponsor: string;
  claimants: { destination: string; predicate: Predicate }[];
}

interface HOfferAsset {
  asset_type: string;
  asset_code?: string;
  asset_issuer?: string;
}

export interface HOffer {
  id: string;
  selling: HOfferAsset;
  buying: HOfferAsset;
  amount: string;
  sponsor?: string;
}

export class AccountMissing extends Error {
  constructor(address: string) {
    super(`No account at ${address}. It was never funded, or it was closed.`);
  }
}

/** "native" or "CODE:ISSUER", the way Horizon writes claimable balance assets. */
export function parseAsset(s: string): AnyAsset {
  if (s === "native") return "native";
  const [code, issuer] = s.split(":");
  return { code, issuer };
}

const offerAsset = (a: HOfferAsset): AnyAsset =>
  a.asset_type === "native" ? "native" : { code: a.asset_code!, issuer: a.asset_issuer! };

export const parseOffer = (o: HOffer): Offer => ({
  id: o.id,
  selling: offerAsset(o.selling),
  buying: offerAsset(o.buying),
  amount: toStroops(o.amount),
  sponsor: o.sponsor,
});

export const parseClaimable = (c: HClaimable): ClaimableBalance => ({
  id: c.id,
  asset: parseAsset(c.asset),
  amount: toStroops(c.amount),
  sponsor: c.sponsor,
  claimants: c.claimants,
});

export function parseAccount(
  a: HAccount,
  extra: { offers: HOffer[]; incoming: HClaimable[]; sent: HClaimable[] },
): AccountState {
  let xlm = 0n;
  let poolShares = 0;
  const trustlines: AccountState["trustlines"] = [];
  for (const b of a.balances) {
    if (b.asset_type === "native") xlm = toStroops(b.balance);
    else if (b.asset_type === "liquidity_pool_shares") poolShares++;
    else {
      trustlines.push({
        asset: { code: b.asset_code!, issuer: b.asset_issuer! } satisfies AssetRef,
        balance: toStroops(b.balance),
        buyingLiabilities: toStroops(b.buying_liabilities ?? "0"),
        sellingLiabilities: toStroops(b.selling_liabilities ?? "0"),
        authorized: b.is_authorized !== false,
        sponsor: b.sponsor,
      });
    }
  }
  const names = Object.keys(a.data_attr ?? a.data ?? {});
  return {
    address: a.id,
    xlm,
    subentries: a.subentry_count,
    numSponsoring: a.num_sponsoring ?? 0,
    numSponsored: a.num_sponsored ?? 0,
    trustlines,
    poolShares,
    incoming: extra.incoming.map(parseClaimable),
    sent: extra.sent.map(parseClaimable).filter((c) => c.sponsor === a.id),
    offers: extra.offers.map(parseOffer),
    data: names.map((name) => ({ name, sponsor: a.data_attr?.[name]?.sponsor })),
  };
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Horizon ${res.status} for ${new URL(url).pathname}`);
  return res.json() as Promise<T>;
}

/** Follows Horizon's paging until the records run out or `cap` is reached. */
async function pages<T>(first: string, cap: number, signal?: AbortSignal): Promise<{ records: T[]; capped: boolean }> {
  const records: T[] = [];
  let url: string | undefined = first;
  while (url && records.length < cap) {
    const page: { _embedded: { records: T[] }; _links: { next?: { href: string } } } =
      await getJson(url, signal);
    records.push(...page._embedded.records);
    url = page._embedded.records.length === 200 ? page._links.next?.href : undefined;
  }
  // Horizon always links a next page, so a full last page needs one look ahead to know if more exist.
  let capped = records.length > cap;
  if (!capped && records.length === cap && url) {
    const next = new URL(url);
    next.searchParams.set("limit", "1");
    capped = (await getJson<{ _embedded: { records: T[] } }>(next.toString(), signal))._embedded.records.length > 0;
  }
  return { records: records.slice(0, cap), capped };
}

export interface Loaded {
  state: AccountState;
  /** True when an account had more claimable balances or offers than we read. */
  capped: boolean;
}

export async function loadAccount(net: Network, address: string, cap = 2000, signal?: AbortSignal): Promise<Loaded> {
  const res = await fetch(`${net.horizon}/accounts/${address}`, { signal });
  if (res.status === 404) throw new AccountMissing(address);
  if (!res.ok) throw new Error(`Horizon ${res.status} reading ${address}`);
  const account = (await res.json()) as HAccount;
  const q = `limit=200&order=asc`;
  const [offers, incoming, sent] = await Promise.all([
    pages<HOffer>(`${net.horizon}/offers?seller=${address}&${q}`, cap, signal),
    pages<HClaimable>(`${net.horizon}/claimable_balances?claimant=${address}&${q}`, cap, signal),
    pages<HClaimable>(`${net.horizon}/claimable_balances?sponsor=${address}&${q}`, cap, signal),
  ]);
  return {
    state: parseAccount(account, {
      offers: offers.records,
      incoming: incoming.records,
      sent: sent.records,
    }),
    capped: offers.capped || incoming.capped || sent.capped,
  };
}
