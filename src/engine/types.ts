// Amounts are stroops (1 XLM = 10,000,000) as bigint, so nothing is lost to floating point.

export const STROOPS = 10_000_000n;
/** Every subentry (trustline, offer, data entry, signer) locks one base reserve: 0.5 XLM. */
export const BASE_RESERVE = 5_000_000n;
/** A transaction holds at most 100 operations. */
export const MAX_OPS = 100;

export type AssetRef = { code: string; issuer: string };
export type AnyAsset = AssetRef | "native";

export const assetKey = (a: AnyAsset) => (a === "native" ? "native" : `${a.code}:${a.issuer}`);

/** Horizon's claim predicate, as JSON. */
export type Predicate =
  | { unconditional: true }
  | { and: Predicate[] }
  | { or: Predicate[] }
  | { not: Predicate }
  | { abs_before: string; abs_before_epoch?: string }
  | { rel_before: string };

export interface Trustline {
  asset: AssetRef;
  balance: bigint;
  buyingLiabilities: bigint;
  sellingLiabilities: bigint;
  authorized: boolean;
  /** Who pays this trustline's reserve, when it isn't the account itself. */
  sponsor?: string;
}

export interface ClaimableBalance {
  id: string;
  asset: AnyAsset;
  amount: bigint;
  /** The account whose reserve holds the balance open: normally its sender. */
  sponsor: string;
  claimants: { destination: string; predicate: Predicate }[];
}

export interface Offer {
  id: string;
  selling: AnyAsset;
  buying: AnyAsset;
  amount: bigint;
  sponsor?: string;
}

export interface DataEntry {
  name: string;
  sponsor?: string;
}

export interface AccountState {
  address: string;
  xlm: bigint;
  subentries: number;
  numSponsoring: number;
  numSponsored: number;
  trustlines: Trustline[];
  poolShares: number;
  /** Balances the account can claim. */
  incoming: ClaimableBalance[];
  /** Balances whose reserve the account pays: ones it sent. */
  sent: ClaimableBalance[];
  offers: Offer[];
  data: DataEntry[];
}

/** XLM the account can't spend: two base reserves plus one per subentry, adjusted for sponsorship. */
export function minimumBalance(s: Pick<AccountState, "subentries" | "numSponsoring" | "numSponsored">) {
  return BigInt(2 + s.subentries + s.numSponsoring - s.numSponsored) * BASE_RESERVE;
}

/** "12.3456789" → 123456789n. Horizon always sends 7 decimals, but shorter input is accepted. */
export function toStroops(amount: string): bigint {
  const [whole, frac = ""] = amount.split(".");
  if (!/^\d+$/.test(whole) || !/^\d{0,7}$/.test(frac)) throw new Error(`Not an amount: ${amount}`);
  return BigInt(whole) * STROOPS + BigInt(frac.padEnd(7, "0"));
}

/** 123456789n → "12.3456789", the form Stellar operations take. */
export function fromStroops(units: bigint): string {
  const sign = units < 0n ? "-" : "";
  const v = units < 0n ? -units : units;
  return `${sign}${v / STROOPS}.${(v % STROOPS).toString().padStart(7, "0")}`;
}
