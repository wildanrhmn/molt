// Reclaim for wallets that sponsor their users' accounts.
//
// When a wallet sponsors an account, the XLM it locks stays locked for as long as the account exists,
// and only the user's key can close the account. This lets the user approve, up front, one exact
// cleanup: remove the empty token lines and close the account into the sponsor. The approval is a
// pre-authorised transaction signer, so it is valid only after a set time and only at the account's
// current sequence number. Any transaction the user makes moves the sequence on and voids it.

import {
  Account,
  Asset,
  type FeeBumpTransaction,
  type Keypair,
  Operation,
  StrKey,
  type Transaction,
  TransactionBuilder,
  type xdr,
} from "@stellar/stellar-sdk";
import type { Network } from "../engine/network.ts";
import { type AssetRef, toStroops } from "../engine/types.ts";

/** A reclaim the account has approved. Store it; nothing in it is secret. */
export interface Armed {
  account: string;
  sponsor: string;
  /** The account's sequence number when it was armed. The reclaim uses the next one. */
  sequence: string;
  /** Unix seconds after which the reclaim can be submitted. */
  validAfter: number;
  /** The token lines the reclaim removes. They must be empty when it runs. */
  assets: AssetRef[];
  /** The reclaim transaction, unsigned: the account's pre-authorised signer stands in for a signature. */
  envelope: string;
  /** Its hash, hex. */
  hash: string;
}

export interface Prepare {
  account: string;
  sponsor: string;
  sequence: string;
  assets: AssetRef[];
  validAfter: number;
}

/** Builds the reclaim the account will approve: remove each token line, then merge into the sponsor. */
export function prepare(p: Prepare, net: Network): Armed {
  const tx = new TransactionBuilder(new Account(p.account, p.sequence), {
    fee: "100",
    networkPassphrase: net.passphrase,
    timebounds: { minTime: p.validAfter, maxTime: 0 },
  });
  for (const a of p.assets) tx.addOperation(Operation.changeTrust({ asset: new Asset(a.code, a.issuer), limit: "0" }));
  tx.addOperation(Operation.accountMerge({ destination: p.sponsor }));
  const built = tx.build();
  return { ...p, envelope: built.toXDR(), hash: toHex(built.hash()) };
}

const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const fromHex = (h: string) => Uint8Array.from(h.match(/../g) ?? [], (x) => parseInt(x, 16));

/** How the approval shows in the account's signer list. */
export const signerKey = (a: Pick<Armed, "hash">) => StrKey.encodePreAuthTx(fromHex(a.hash));

/**
 * Operations that approve the reclaim: the account adds its hash as a signer, with the sponsor
 * paying that signer's reserve. Put them in a transaction whose source is the sponsor, so the
 * account's own sequence number doesn't move, and have both sign it.
 */
export function armOps(a: Armed): xdr.Operation[] {
  return [
    Operation.beginSponsoringFutureReserves({ source: a.sponsor, sponsoredId: a.account }),
    // Weight 255 meets any threshold, and this signer can only ever authorise that one transaction.
    Operation.setOptions({ source: a.account, signer: { preAuthTx: a.hash, weight: 255 } }),
    Operation.endSponsoringFutureReserves({ source: a.account }),
  ];
}

/** Withdraws an approval. */
export function disarmOp(a: Armed): xdr.Operation {
  return Operation.setOptions({ source: a.account, signer: { preAuthTx: a.hash, weight: 0 } });
}

/**
 * Any transaction from the account voids its approval, so the wallet renews it inside the user's own
 * transactions: add these operations, with `next` prepared at that transaction's sequence number.
 * The stale approval is removed so its reserve comes back to the sponsor.
 */
export function renewOps(stale: Armed | null, next: Armed): xdr.Operation[] {
  return [...(stale ? [disarmOp(stale)] : []), ...armOps(next)];
}

/** What Horizon says about the account, as much as the check needs. */
export interface Live {
  sequence: string;
  xlm: bigint;
  lines: { asset: AssetRef; balance: bigint }[];
  subentries: number;
  signers: string[];
}

export type Verdict = { ok: true } | { ok: false; reason: string };

/** XLM the account may hold of its own and still be reclaimed; the merge hands it to the sponsor. */
export const DUST = 100_000n;

/** Whether the reclaim should be sent now. The network would refuse most bad cases anyway; this says why first. */
export function check(a: Armed, live: Live | null, now: number): Verdict {
  if (!live) return { ok: false, reason: "The account is already closed." };
  if (!live.signers.includes(signerKey(a)))
    return { ok: false, reason: "The account hasn't approved this reclaim, or withdrew it." };
  if (live.sequence !== a.sequence) return { ok: false, reason: "The account has been used since, so the reclaim no longer applies." };
  if (now < a.validAfter) return { ok: false, reason: "The account hasn't been dormant long enough yet." };
  const key = (x: AssetRef) => `${x.code}:${x.issuer}`;
  const armed = new Set(a.assets.map(key));
  if (live.lines.some((l) => !armed.has(key(l.asset)))) return { ok: false, reason: "The account holds a token the reclaim doesn't cover." };
  if (live.lines.some((l) => l.balance > 0n)) return { ok: false, reason: "The account still holds a token balance." };
  if (live.subentries !== live.lines.length + live.signers.length)
    return { ok: false, reason: "The account has other entries, such as orders or data." };
  if (live.xlm > DUST) return { ok: false, reason: "The account holds XLM of its own." };
  return { ok: true };
}

/**
 * The reclaim wrapped so the sponsor pays its fee: a dormant account usually has no XLM to pay with.
 * Send it only after check() passes. If the network refuses it, the approval is still used up.
 */
export function bumped(a: Armed, sponsor: Keypair, net: Network, feePerOp = 1000): FeeBumpTransaction {
  const inner = TransactionBuilder.fromXDR(a.envelope, net.passphrase) as Transaction;
  const fee = TransactionBuilder.buildFeeBumpTransaction(sponsor, String(feePerOp), inner, net.passphrase);
  fee.sign(sponsor);
  return fee;
}

interface HAccount {
  sequence: string;
  subentry_count: number;
  balances: { asset_type: string; asset_code?: string; asset_issuer?: string; balance: string }[];
  signers: { key: string; type: string }[];
}

export async function readLive(net: Network, address: string): Promise<Live | null> {
  const res = await fetch(`${net.horizon}/accounts/${address}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Horizon ${res.status} reading ${address}`);
  const h = (await res.json()) as HAccount;
  return {
    sequence: h.sequence,
    xlm: toStroops(h.balances.find((b) => b.asset_type === "native")?.balance ?? "0"),
    lines: h.balances
      .filter((b) => b.asset_code && b.asset_issuer)
      .map((b) => ({ asset: { code: b.asset_code!, issuer: b.asset_issuer! }, balance: toStroops(b.balance) })),
    subentries: h.subentry_count,
    signers: h.signers.filter((s) => s.type !== "ed25519_public_key" || s.key !== address).map((s) => s.key),
  };
}
