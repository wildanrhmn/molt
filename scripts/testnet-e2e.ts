// Builds a cluttered testnet account, then scans, classifies, signs and submits the cleanup
// with the same engine the app uses, and checks what's left. Testnet only, funded by friendbot.
import { Horizon, type Transaction } from "@stellar/stellar-sdk";
import { loadAccount } from "../src/engine/account.ts";
import { batches, transactions } from "../src/engine/build.ts";
import { classify } from "../src/engine/classify.ts";
import { buildDemo } from "../src/engine/demo.ts";
import { accountExists, reach, sellQuote } from "../src/engine/market.ts";
import { NETWORKS } from "../src/engine/network.ts";
import { fromStroops, minimumBalance } from "../src/engine/types.ts";

const net = NETWORKS.testnet;
const server = new Horizon.Server(net.horizon);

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

const { user, scam, friend } = await buildDemo((t) => console.log(`… ${t}`));
console.log("user", user.publicKey());

const before = (await loadAccount(net, user.publicKey())).state;
console.log(`before: ${before.subentries} subentries, ${before.numSponsoring} sponsoring, min ${fromStroops(minimumBalance(before))} XLM`);

const plan = await classify(before, {
  flagged: (i) => i === scam,
  issuerExists: (i) => accountExists(net, i),
  quote: (a, amount) => sellQuote(net, a, amount),
  reach: (assets) => reach(net, assets),
  now: Math.floor(Date.now() / 1000),
});
for (const i of plan.items) console.log(`  ${i.on ? "[x]" : "[ ]"} ${i.group.padEnd(7)} ${i.label.padEnd(12)} ${fromStroops(i.frees).padStart(11)}  ${i.reason}`);
for (const h of plan.held) console.log(`  held  ${h.label}: ${h.reason}`);

const by = (label: string) => plan.items.find((i) => i.label === label);
check(by("AIRDROP")?.on === true && by("AIRDROP")?.action.type === "burn", "scam token: burn, on");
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
