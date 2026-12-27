// The reclaim run live on testnet, for the wallets page: the same story scripts/reclaim-testnet.ts
// proves, told step by step. A wallet signs up three users and pays their reserves; each approves a
// reclaim; one keeps using the wallet, one receives a token, one goes quiet. Then the wallet reclaims.
import { Account, Asset, Keypair, Operation, TransactionBuilder, type xdr } from "@stellar/stellar-sdk";
import { NETWORKS } from "../engine/network.ts";
import { sequenceOf, submit } from "../engine/submit.ts";
import { BASE_RESERVE } from "../engine/types.ts";
import { type Armed, armOps, bumped, check, prepare, readLive, renewOps } from "./reclaim.ts";

const net = NETWORKS.testnet;

/** How long "a quiet year" lasts here. */
export const QUIET = 30;

export const USERS = ["quiet", "active", "holder"] as const;
export type Who = (typeof USERS)[number];

export type Event =
  | { kind: "step"; step: number }
  | { kind: "tx"; step: number; hash: string }
  | { kind: "locked"; stroops: bigint }
  | { kind: "user"; who: Who; state: "open" | "armed" | "used" | "reclaimed" | "refused"; note?: string; hash?: string }
  | { kind: "wait"; until: number };

async function fund(kp: Keypair) {
  const res = await fetch(`https://friendbot.stellar.org?addr=${kp.publicKey()}`);
  if (!res.ok) throw new Error(`Friendbot couldn't fund a test account (${res.status})`);
}

async function send(source: Keypair, ops: xdr.Operation[], signers: Keypair[] = []) {
  const tx = new TransactionBuilder(new Account(source.publicKey(), await sequenceOf(net, source.publicKey())), {
    fee: "1000",
    networkPassphrase: net.passphrase,
  }).setTimeout(60);
  ops.forEach((op) => tx.addOperation(op));
  const built = tx.build();
  [source, ...signers].forEach((k) => built.sign(k));
  return submit(net, built.toXDR());
}

async function locked(sponsor: Keypair) {
  const res = await fetch(`${net.horizon}/accounts/${sponsor.publicKey()}`);
  const a = (await res.json()) as { num_sponsoring: number };
  return BigInt(a.num_sponsoring) * BASE_RESERVE;
}

export async function runReclaim(emit: (e: Event) => void) {
  const sponsor = Keypair.random();
  const issuer = Keypair.random();
  const user: Record<Who, Keypair> = { quiet: Keypair.random(), active: Keypair.random(), holder: Keypair.random() };
  const usdx = new Asset("USDX", issuer.publicKey());
  const assets = [{ code: "USDX", issuer: issuer.publicKey() }];

  emit({ kind: "step", step: 0 });
  await Promise.all([fund(sponsor), fund(issuer)]);

  emit({ kind: "step", step: 1 });
  const signup = await send(
    sponsor,
    USERS.flatMap((w) => [
      Operation.beginSponsoringFutureReserves({ sponsoredId: user[w].publicKey() }),
      Operation.createAccount({ destination: user[w].publicKey(), startingBalance: "0" }),
      Operation.changeTrust({ source: user[w].publicKey(), asset: usdx }),
      Operation.endSponsoringFutureReserves({ source: user[w].publicKey() }),
    ]),
    USERS.map((w) => user[w]),
  );
  emit({ kind: "tx", step: 1, hash: signup });
  USERS.forEach((who) => emit({ kind: "user", who, state: "open" }));
  emit({ kind: "locked", stroops: await locked(sponsor) });

  emit({ kind: "step", step: 2 });
  const validAfter = Math.floor(Date.now() / 1000) + QUIET;
  const armed = {} as Record<Who, Armed>;
  for (const w of USERS)
    armed[w] = prepare(
      { account: user[w].publicKey(), sponsor: sponsor.publicKey(), sequence: await sequenceOf(net, user[w].publicKey()), assets, validAfter },
      net,
    );
  const arm = await send(
    sponsor,
    USERS.flatMap((w) => armOps(armed[w])),
    USERS.map((w) => user[w]),
  );
  emit({ kind: "tx", step: 2, hash: arm });
  USERS.forEach((who) => emit({ kind: "user", who, state: "armed" }));
  emit({ kind: "locked", stroops: await locked(sponsor) });

  emit({ kind: "step", step: 3 });
  // The active user sends a transaction through the wallet, which renews the approval inside it.
  const stale = armed.active;
  const fresh = prepare({ ...stale, sequence: String(BigInt(stale.sequence) + 1n) }, net);
  const own = new TransactionBuilder(new Account(user.active.publicKey(), stale.sequence), { fee: "100", networkPassphrase: net.passphrase })
    .addOperation(Operation.setOptions({ homeDomain: "wallet.example" }));
  renewOps(stale, fresh).forEach((op) => own.addOperation(op));
  const inner = own.setTimeout(60).build();
  inner.sign(user.active, sponsor);
  const fee = TransactionBuilder.buildFeeBumpTransaction(sponsor, "1000", inner, net.passphrase);
  fee.sign(sponsor);
  const [used, paid] = await Promise.all([
    submit(net, fee.toXDR()),
    send(issuer, [Operation.payment({ destination: user.holder.publicKey(), asset: usdx, amount: "5" })]),
  ]);
  armed.active = fresh;
  emit({ kind: "tx", step: 3, hash: used });
  emit({ kind: "tx", step: 3, hash: paid });
  emit({ kind: "user", who: "active", state: "used", note: "Used the wallet. Approval renewed." });
  emit({ kind: "user", who: "holder", state: "used", note: "Received 5 USDX." });

  emit({ kind: "step", step: 4 });
  const until = (validAfter + 6) * 1000;
  emit({ kind: "wait", until });
  await new Promise((r) => setTimeout(r, Math.max(0, until - Date.now())));

  emit({ kind: "step", step: 5 });
  for (const who of USERS) {
    const verdict = check(armed[who], await readLive(net, user[who].publicKey()), Math.floor(Date.now() / 1000));
    if (verdict.ok) {
      const hash = await submit(net, bumped(armed[who], sponsor, net).toXDR());
      emit({ kind: "tx", step: 5, hash });
      emit({ kind: "user", who, state: "reclaimed", note: "Closed. Its reserves came back.", hash });
      emit({ kind: "locked", stroops: await locked(sponsor) });
      continue;
    }
    // Don't send it anyway: the network would refuse the merge, but the failed attempt still uses up
    // the approval, and the account could never be reclaimed later.
    emit({ kind: "user", who, state: "refused", note: `${verdict.reason} It stays open.` });
  }
  emit({ kind: "locked", stroops: await locked(sponsor) });
  return { sponsor: sponsor.publicKey() };
}
