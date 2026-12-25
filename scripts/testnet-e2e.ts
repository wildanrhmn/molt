// Builds a cluttered testnet account, then scans, classifies, signs and submits the cleanup
// with the same engine the app uses, and checks what's left. Testnet only, funded by friendbot.
import {
  Asset,
  Claimant,
  Horizon,
  Keypair,
  Operation,
  TransactionBuilder,
  type Transaction,
  type xdr,
} from "@stellar/stellar-sdk";
import { loadAccount } from "../src/engine/account.ts";
import { batches, transactions } from "../src/engine/build.ts";
import { classify } from "../src/engine/classify.ts";
import { accountExists, sellQuote } from "../src/engine/market.ts";
import { NETWORKS } from "../src/engine/network.ts";
import { fromStroops, minimumBalance } from "../src/engine/types.ts";

const net = NETWORKS.testnet;
const server = new Horizon.Server(net.horizon);

async function fund(kp: Keypair) {
  const res = await fetch(`https://friendbot.stellar.org?addr=${kp.publicKey()}`);
  if (!res.ok) throw new Error(`friendbot ${res.status}`);
}

async function send(source: Keypair, ops: xdr.Operation[], signers: Keypair[] = []) {
  const acc = await server.loadAccount(source.publicKey());
  const tx = new TransactionBuilder(acc, { fee: "1000", networkPassphrase: net.passphrase }).setTimeout(60);
  ops.forEach((op) => tx.addOperation(op));
  const built = tx.build();
  built.sign(source, ...signers);
  return submit(built);
}

async function submit(tx: Transaction) {
  try {
    const r = await server.submitTransaction(tx);
    return r.hash;
  } catch (e) {
    const codes = (e as { response?: { data?: { extras?: { result_codes?: unknown } } } }).response?.data?.extras
      ?.result_codes;
    throw new Error(`submit failed: ${JSON.stringify(codes ?? (e as Error).message)}`);
  }
}

const check = (ok: boolean, what: string) => {
  console.log(`${ok ? "✓" : "✗"} ${what}`);
  if (!ok) process.exitCode = 1;
};

const [user, scam, ghost, nobid, gold, keep, usdx, maker, friend] = Array.from({ length: 9 }, () => Keypair.random());
await Promise.all([user, scam, ghost, nobid, gold, keep, usdx, maker, friend].map(fund));
console.log("user", user.publicKey());

const A = {
  SCAM: new Asset("SCAM", scam.publicKey()),
  GHOST: new Asset("GHOST", ghost.publicKey()),
  NOBID: new Asset("NOBID", nobid.publicKey()),
  EMPTY: new Asset("EMPTY", nobid.publicKey()),
  GOLD: new Asset("GOLD", gold.publicKey()),
  KEEP: new Asset("KEEP", keep.publicKey()),
  USDX: new Asset("USDX", usdx.publicKey()),
};

// The user trusts everything except USDX, which arrives as a claimable balance.
await send(user, [A.SCAM, A.GHOST, A.NOBID, A.EMPTY, A.GOLD, A.KEEP].map((asset) => Operation.changeTrust({ asset })));
await send(maker, [A.GOLD, A.KEEP, A.USDX].map((asset) => Operation.changeTrust({ asset })));
await send(scam, [Operation.payment({ destination: user.publicKey(), asset: A.SCAM, amount: "1000" })]);
await send(ghost, [Operation.payment({ destination: user.publicKey(), asset: A.GHOST, amount: "50" })]);
await send(nobid, [Operation.payment({ destination: user.publicKey(), asset: A.NOBID, amount: "30" })]);
await send(gold, [Operation.payment({ destination: user.publicKey(), asset: A.GOLD, amount: "10" })]);
await send(ghost, [Operation.accountMerge({ destination: friend.publicKey() })]);
// A market for GOLD, KEEP and USDX: the maker bids XLM for them.
await send(maker, [
  Operation.manageBuyOffer({ selling: Asset.native(), buying: A.USDX, buyAmount: "100", price: "0.1" }),
  Operation.manageBuyOffer({ selling: Asset.native(), buying: A.GOLD, buyAmount: "100", price: "0.5" }),
  Operation.manageBuyOffer({ selling: Asset.native(), buying: A.KEEP, buyAmount: "100", price: "0.5" }),
]);
await send(usdx, [
  Operation.createClaimableBalance({
    asset: A.USDX,
    amount: "25",
    claimants: [new Claimant(user.publicKey(), Claimant.predicateUnconditional())],
  }),
]);
const soon = Math.floor(Date.now() / 1000) + 8;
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
await new Promise((r) => setTimeout(r, 10_000));

const before = (await loadAccount(net, user.publicKey())).state;
console.log(`before: ${before.subentries} subentries, ${before.numSponsoring} sponsoring, min ${fromStroops(minimumBalance(before))} XLM`);

const plan = await classify(before, {
  flagged: (i) => i === scam.publicKey(),
  issuerExists: (i) => accountExists(net, i),
  quote: (a, amount) => sellQuote(net, a, amount),
  now: Math.floor(Date.now() / 1000),
});
for (const i of plan.items) console.log(`  ${i.on ? "[x]" : "[ ]"} ${i.group.padEnd(7)} ${i.label.padEnd(12)} ${fromStroops(i.frees).padStart(11)}  ${i.reason}`);
for (const h of plan.held) console.log(`  held  ${h.label}: ${h.reason}`);

const by = (label: string) => plan.items.find((i) => i.label === label);
check(by("SCAM")?.on === true && by("SCAM")?.action.type === "burn", "scam token: burn, on");
check(by("GHOST")?.reason === "Its issuer closed their account", "deleted issuer recognised");
check(by("NOBID")?.reason === "Nobody buys it", "unsellable token recognised");
check(by("EMPTY")?.on === true && by("GOLD")?.action.type === "sell" && by("GOLD")?.on === false, "empty removed, sellable offered");
check(by("KEEP")?.on === false, "empty but tradable kept by default");
check(plan.held.some((h) => h.reason.includes("hasn't been claimed")), "unclaimed send held");

// Opt into everything a user could pick, to exercise every operation.
for (const i of plan.items) i.on = true;
const list = batches(plan.items, user.publicKey(), { bps: 1000, to: friend.publicKey() });
const acc = await server.loadAccount(user.publicKey());
const txs = transactions(list, { address: user.publicKey(), sequence: acc.sequenceNumber() }, net, 1000);
console.log(`${txs.length} transactions: ${list.map((b) => `${b.ops.length} ops`).join(", ")}`);
for (const tx of txs) {
  tx.sign(user);
  console.log("  submitted", await submit(tx));
}

const after = (await loadAccount(net, user.publicKey())).state;
console.log(`after: ${after.subentries} subentries, ${after.numSponsoring} sponsoring, min ${fromStroops(minimumBalance(after))} XLM`);
check(after.trustlines.map((t) => t.asset.code).toSorted().join() === "USDX", "only the claimed USDX trustline is left");
check(after.trustlines[0]?.balance === 25_0000000n, "25 USDX claimed");
check(after.offers.length === 0 && after.data.length === 0, "orders cancelled and data removed");
check(after.sent.length === 1, "expired send taken back, pending one left alone");
check(minimumBalance(after) < minimumBalance(before), `reserve down ${fromStroops(minimumBalance(before) - minimumBalance(after))} XLM`);
check(after.xlm > before.xlm, `spendable balance up ${fromStroops(after.xlm - before.xlm)} XLM (incl. sale and taken-back send, after the 10% fee)`);
