import {
  Account,
  Asset,
  Claimant,
  Keypair,
  Operation,
  TransactionBuilder,
  type xdr,
} from "@stellar/stellar-sdk";
import { NETWORKS } from "./network.ts";
import { sequenceOf, submit } from "./submit.ts";

const net = NETWORKS.testnet;

async function fund(kp: Keypair) {
  const res = await fetch(`https://friendbot.stellar.org?addr=${kp.publicKey()}`);
  if (!res.ok) throw new Error(`Friendbot couldn't fund a test account (${res.status})`);
}

async function send(source: Keypair, ops: xdr.Operation[]) {
  const tx = new TransactionBuilder(new Account(source.publicKey(), await sequenceOf(net, source.publicKey())), {
    fee: "1000",
    networkPassphrase: net.passphrase,
  }).setTimeout(60);
  ops.forEach((op) => tx.addOperation(op));
  const built = tx.build();
  built.sign(source);
  return submit(net, built.toXDR());
}

export interface Demo {
  user: Keypair;
  /** The issuer that plays a scam issuer; the real list doesn't cover testnet. */
  scam: string;
  friend: Keypair;
}

/**
 * A testnet account cluttered the way real ones get: a scam token, a token whose issuer closed,
 * one nobody buys, empty holdings, a token with buyers, open orders, a stored note, a payment
 * waiting, and one it sent that nobody claimed.
 */
export async function buildDemo(step: (text: string) => void = () => {}): Promise<Demo> {
  const [user, scam, ghost, nobid, gold, keep, usdx, maker, friend] = Array.from({ length: 9 }, () => Keypair.random());
  step("Creating test accounts");
  await Promise.all([user, scam, ghost, nobid, gold, keep, usdx, maker, friend].map(fund));

  const A = {
    SCAM: new Asset("AIRDROP", scam.publicKey()),
    GHOST: new Asset("GHOST", ghost.publicKey()),
    NOBID: new Asset("NOBID", nobid.publicKey()),
    EMPTY: new Asset("EMPTY", nobid.publicKey()),
    GOLD: new Asset("GOLD", gold.publicKey()),
    KEEP: new Asset("KEEP", keep.publicKey()),
    USDX: new Asset("USDX", usdx.publicKey()),
  };

  step("Filling it with tokens");
  await Promise.all([
    send(user, [A.SCAM, A.GHOST, A.NOBID, A.EMPTY, A.GOLD, A.KEEP].map((asset) => Operation.changeTrust({ asset }))),
    send(maker, [A.GOLD, A.KEEP, A.USDX].map((asset) => Operation.changeTrust({ asset }))),
  ]);
  await Promise.all([
    send(scam, [Operation.payment({ destination: user.publicKey(), asset: A.SCAM, amount: "1000" })]),
    send(ghost, [Operation.payment({ destination: user.publicKey(), asset: A.GHOST, amount: "50" })]),
    send(nobid, [Operation.payment({ destination: user.publicKey(), asset: A.NOBID, amount: "30" })]),
    send(gold, [Operation.payment({ destination: user.publicKey(), asset: A.GOLD, amount: "10" })]),
    send(usdx, [
      Operation.createClaimableBalance({
        asset: A.USDX,
        amount: "25",
        claimants: [new Claimant(user.publicKey(), Claimant.predicateUnconditional())],
      }),
    ]),
    send(maker, [
      Operation.manageBuyOffer({ selling: Asset.native(), buying: A.GOLD, buyAmount: "100", price: "0.5" }),
      Operation.manageBuyOffer({ selling: Asset.native(), buying: A.KEEP, buyAmount: "100", price: "0.5" }),
      Operation.manageBuyOffer({ selling: Asset.native(), buying: A.USDX, buyAmount: "100", price: "0.1" }),
    ]),
  ]);

  step("Leaving orders, a note and an unclaimed payment");
  await send(ghost, [Operation.accountMerge({ destination: friend.publicKey() })]);
  const soon = Math.floor(Date.now() / 1000) + 6;
  await send(user, [
    Operation.manageBuyOffer({ selling: Asset.native(), buying: A.SCAM, buyAmount: "10", price: "0.01" }),
    Operation.manageSellOffer({ selling: Asset.native(), buying: A.KEEP, amount: "3", price: "3" }),
    Operation.manageData({ name: "config", value: "x" }),
    Operation.createClaimableBalance({
      asset: Asset.native(),
      amount: "2",
      claimants: [
        new Claimant(friend.publicKey(), Claimant.predicateUnconditional()),
        new Claimant(user.publicKey(), Claimant.predicateNot(Claimant.predicateBeforeAbsoluteTime(String(soon)))),
      ],
    }),
    Operation.createClaimableBalance({
      asset: Asset.native(),
      amount: "1",
      claimants: [new Claimant(friend.publicKey(), Claimant.predicateUnconditional())],
    }),
  ]);
  // The unclaimed payment becomes the sender's to take back a few seconds from now.
  await new Promise((r) => setTimeout(r, Math.max(0, soon * 1000 - Date.now()) + 1500));
  return { user, scam: scam.publicKey(), friend };
}
