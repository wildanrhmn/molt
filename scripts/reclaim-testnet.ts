// Proves the wallet reclaim on testnet: a sponsor onboards four accounts and arms a reclaim on each.
// The dormant one is reclaimed. So is the one whose user was active, because the wallet renewed the
// approval inside the user's transaction. The one that was used without a renewal, and the one
// holding a token, can't be.
import { Account, Asset, type FeeBumpTransaction, Keypair, Operation, type Transaction, TransactionBuilder, type xdr } from "@stellar/stellar-sdk";
import { NETWORKS } from "../src/engine/network.ts";
import { sequenceOf } from "../src/engine/submit.ts";
import { type Armed, armOps, bumped, check, prepare, readLive, renewOps } from "../src/reclaim/reclaim.ts";

const net = NETWORKS.testnet;
const WAIT = 40;

const ok = (good: boolean, what: string) => {
  console.log(`${good ? "✓" : "✗"} ${what}`);
  if (!good) process.exitCode = 1;
};

async function post(tx: Transaction | FeeBumpTransaction) {
  const res = await fetch(`${net.horizon}/transactions`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ tx: tx.toXDR() }),
  });
  const body = (await res.json()) as { hash?: string; extras?: { result_codes?: Record<string, unknown> } };
  return res.ok ? { hash: body.hash! } : { codes: body.extras?.result_codes ?? {} };
}

async function send(source: Keypair, ops: xdr.Operation[], signers: Keypair[] = []) {
  const tx = new TransactionBuilder(new Account(source.publicKey(), await sequenceOf(net, source.publicKey())), {
    fee: "1000",
    networkPassphrase: net.passphrase,
  }).setTimeout(60);
  ops.forEach((op) => tx.addOperation(op));
  const built = tx.build();
  [source, ...signers].forEach((k) => built.sign(k));
  const r = await post(built);
  if (!("hash" in r)) throw new Error(`failed: ${JSON.stringify(r.codes)}`);
  return r.hash;
}

const sponsoring = async (k: Keypair) =>
  ((await (await fetch(`${net.horizon}/accounts/${k.publicKey()}`)).json()) as { num_sponsoring: number }).num_sponsoring;

const [sponsor, issuer, dormant, active, holder, renewed] = Array.from({ length: 6 }, () => Keypair.random());
const users = [dormant, active, holder, renewed];
const usdx = new Asset("USDX", issuer.publicKey());
const assets = [{ code: "USDX", issuer: issuer.publicKey() }];

console.log("… funding the sponsor and the token issuer");
for (const k of [sponsor, issuer]) {
  const r = await fetch(`https://friendbot.stellar.org?addr=${k.publicKey()}`);
  if (!r.ok) throw new Error(`friendbot ${r.status}`);
}

console.log("… the sponsor onboards four accounts with no XLM of their own, each with a USDX line");
for (const u of users) {
  await send(
    sponsor,
    [
      Operation.beginSponsoringFutureReserves({ sponsoredId: u.publicKey() }),
      Operation.createAccount({ destination: u.publicKey(), startingBalance: "0" }),
      Operation.changeTrust({ source: u.publicKey(), asset: usdx }),
      Operation.endSponsoringFutureReserves({ source: u.publicKey() }),
    ],
    [u],
  );
}
await send(issuer, [Operation.payment({ destination: holder.publicKey(), asset: usdx, amount: "5" })]);

console.log(`… each account approves a reclaim valid ${WAIT}s from now`);
const validAfter = Math.floor(Date.now() / 1000) + WAIT;
const armed = new Map<Keypair, Armed>();
for (const u of users) {
  const a = prepare({ account: u.publicKey(), sponsor: sponsor.publicKey(), sequence: await sequenceOf(net, u.publicKey()), assets, validAfter }, net);
  console.log(`  arm ${u.publicKey().slice(0, 6)}… tx ${await send(sponsor, armOps(a), [u])}`);
  armed.set(u, a);
}
const before = await sponsoring(sponsor);
ok(before === 16, `sponsor carries 16 reserves (4 accounts × 2, 4 token lines, 4 approvals): ${before}`);

const early = await post(bumped(armed.get(dormant)!, sponsor, net));
ok("codes" in early && JSON.stringify(early.codes).includes("tx_too_early"), `too early is refused: ${JSON.stringify("codes" in early ? early.codes : early)}`);

// A user transaction, fee paid by the sponsor, optionally carrying extra operations.
async function userTx(u: Keypair, extra: xdr.Operation[] = []) {
  const seq = await sequenceOf(net, u.publicKey());
  const tx = new TransactionBuilder(new Account(u.publicKey(), seq), { fee: "100", networkPassphrase: net.passphrase })
    .addOperation(Operation.setOptions({ homeDomain: "example.com" }));
  extra.forEach((op) => tx.addOperation(op));
  const built = tx.setTimeout(60).build();
  built.sign(u);
  if (extra.length) built.sign(sponsor);
  const fb = TransactionBuilder.buildFeeBumpTransaction(sponsor, "1000", built, net.passphrase);
  fb.sign(sponsor);
  return post(fb);
}

console.log("… one user is active without a renewal; another is active and the wallet renews the approval");
const touched = await userTx(active);
ok("hash" in touched, `active user tx ${"hash" in touched ? touched.hash : JSON.stringify(touched.codes)}`);
const stale = armed.get(renewed)!;
const fresh = prepare({ ...stale, sequence: String(BigInt(stale.sequence) + 1n) }, net);
const renewedTx = await userTx(renewed, renewOps(stale, fresh));
ok("hash" in renewedTx, `renewed user tx ${"hash" in renewedTx ? renewedTx.hash : JSON.stringify(renewedTx.codes)}`);
armed.set(renewed, fresh);
ok((await sponsoring(sponsor)) === before, "renewing swaps the approval without locking more XLM");

process.stdout.write("… waiting for the dormancy period");
while (Math.floor(Date.now() / 1000) < validAfter + 8) {
  await new Promise((r) => setTimeout(r, 2000));
  process.stdout.write(".");
}
console.log();

const now = () => Math.floor(Date.now() / 1000);
const verdict = check(armed.get(dormant)!, await readLive(net, dormant.publicKey()), now());
ok(verdict.ok, "dormant account passes the check");
const done = await post(bumped(armed.get(dormant)!, sponsor, net));
ok("hash" in done, `dormant account reclaimed: ${"hash" in done ? done.hash : JSON.stringify(done.codes)}`);
ok((await readLive(net, dormant.publicKey())) === null, "dormant account is closed");
const after = await sponsoring(sponsor);
ok(after === before - 4, `sponsor's locked reserves drop by 4 (2 XLM back): ${before} → ${after}`);

const renewedVerdict = check(armed.get(renewed)!, await readLive(net, renewed.publicKey()), now());
ok(renewedVerdict.ok, "renewed account passes the check");
const renewedDone = await post(bumped(armed.get(renewed)!, sponsor, net));
ok("hash" in renewedDone, `renewed account reclaimed: ${"hash" in renewedDone ? renewedDone.hash : JSON.stringify(renewedDone.codes)}`);
ok((await readLive(net, renewed.publicKey())) === null, "renewed account is closed");
ok((await sponsoring(sponsor)) === before - 8, `sponsor's locked reserves: ${before} → ${await sponsoring(sponsor)}`);

const usedVerdict = check(armed.get(active)!, await readLive(net, active.publicKey()), now());
ok(!usedVerdict.ok && /used since/.test(usedVerdict.reason), `active account: "${usedVerdict.ok ? "" : usedVerdict.reason}"`);
const usedForced = await post(bumped(armed.get(active)!, sponsor, net));
ok("codes" in usedForced, `forced anyway, the network refuses it: ${JSON.stringify("codes" in usedForced ? usedForced.codes : usedForced)}`);

const holdVerdict = check(armed.get(holder)!, await readLive(net, holder.publicKey()), now());
ok(!holdVerdict.ok && /token balance/.test(holdVerdict.reason), `account holding USDX: "${holdVerdict.ok ? "" : holdVerdict.reason}"`);
const holdForced = await post(bumped(armed.get(holder)!, sponsor, net));
ok("codes" in holdForced, `forced anyway, the network refuses it: ${JSON.stringify("codes" in holdForced ? holdForced.codes : holdForced)}`);
ok((await readLive(net, holder.publicKey())) !== null && (await readLive(net, active.publicKey())) !== null, "both are still open");

console.log(`sponsor ${sponsor.publicKey()}`);
