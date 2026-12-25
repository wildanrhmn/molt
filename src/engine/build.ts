import {
  Account,
  Asset,
  Operation,
  TransactionBuilder,
  type Transaction,
  type xdr,
} from "@stellar/stellar-sdk";
import type { Action, Item } from "./classify.ts";
import type { Network } from "./network.ts";
import { type AnyAsset, MAX_OPS, fromStroops } from "./types.ts";

const toAsset = (a: AnyAsset) => (a === "native" ? Asset.native() : new Asset(a.code, a.issuer));

export function opsFor(action: Action, me: string): xdr.Operation[] {
  const cancel = (list: { id: string; selling: AnyAsset; buying: AnyAsset }[]) =>
    list.map((o) =>
      Operation.manageSellOffer({
        selling: toAsset(o.selling),
        buying: toAsset(o.buying),
        amount: "0",
        price: "1",
        offerId: o.id,
      }),
    );
  const drop = (a: AnyAsset) => Operation.changeTrust({ asset: toAsset(a), limit: "0" });

  switch (action.type) {
    case "remove":
      return [...cancel(action.cancels), drop(action.asset)];
    case "burn":
      // Paying an asset to its issuer destroys it, even when the issuer account is gone.
      return [
        ...cancel(action.cancels),
        Operation.payment({
          destination: action.asset.issuer,
          asset: toAsset(action.asset),
          amount: fromStroops(action.amount),
        }),
        drop(action.asset),
      ];
    case "sell":
      return [
        ...cancel(action.cancels),
        Operation.pathPaymentStrictSend({
          sendAsset: toAsset(action.asset),
          sendAmount: fromStroops(action.amount),
          destination: me,
          destAsset: Asset.native(),
          destMin: fromStroops(action.minXlm),
          path: action.path.map(toAsset),
        }),
        drop(action.asset),
      ];
    case "cancel":
      return cancel([action.offer]);
    case "unset":
      return [Operation.manageData({ name: action.name, value: null })];
    case "claim":
      return [
        ...(action.trust ? [Operation.changeTrust({ asset: toAsset(action.asset) })] : []),
        ...action.ids.map((balanceId) => Operation.claimClaimableBalance({ balanceId })),
      ];
  }
}

export interface Batch {
  items: Item[];
  ops: xdr.Operation[];
  frees: bigint;
  cut: bigint;
}

export interface Fee {
  /** Basis points of the freed reserve paid to `to`; 0 turns it off. */
  bps: number;
  to: string;
}

/**
 * Packs the chosen items into as few transactions as fit. Items that free reserve go first so
 * claims that add trustlines can use it; sells get their own transaction, so a price that moves
 * between scan and signing can only fail the sale, not the cleanup.
 */
export function batches(items: Item[], me: string, fee?: Fee): Batch[] {
  const rank = (i: Item) => (i.action.type === "sell" ? 2 : i.frees < 0n || i.gain ? 1 : 0);
  const chosen = items.filter((i) => i.on).toSorted((a, b) => rank(a) - rank(b));
  const room = MAX_OPS - (fee && fee.bps > 0 ? 1 : 0);

  const out: Batch[] = [];
  let cur: Batch | null = null;
  let curSells = false;
  for (const item of chosen) {
    const ops = opsFor(item.action, me);
    if (ops.length > room) throw new Error(`${item.label} needs ${ops.length} operations, more than fit`);
    const sell = item.action.type === "sell";
    if (!cur || cur.ops.length + ops.length > room || sell !== curSells) {
      cur = { items: [], ops: [], frees: 0n, cut: 0n };
      curSells = sell;
      out.push(cur);
    }
    cur.items.push(item);
    cur.ops.push(...ops);
    cur.frees += item.frees;
  }

  if (fee && fee.bps > 0) {
    for (const b of out) {
      b.cut = b.frees > 0n ? (b.frees * BigInt(fee.bps)) / 10_000n : 0n;
      if (b.cut > 0n) {
        b.ops.push(Operation.payment({ destination: fee.to, asset: Asset.native(), amount: fromStroops(b.cut) }));
      }
    }
  }
  return out;
}

/** Turns batches into unsigned transactions with consecutive sequence numbers. */
export function transactions(
  list: Batch[],
  source: { address: string; sequence: string },
  net: Network,
  feePerOp: number,
  timeoutSec = 900,
): Transaction[] {
  const account = new Account(source.address, source.sequence);
  return list.map((b) => {
    const tx = new TransactionBuilder(account, {
      fee: String(feePerOp),
      networkPassphrase: net.passphrase,
    }).setTimeout(timeoutSec);
    b.ops.forEach((op) => tx.addOperation(op));
    return tx.build();
  });
}
