import { Keypair, Operation, type Transaction, TransactionBuilder } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { NETWORKS } from "../engine/network.ts";
import { armOps, bumped, check, disarmOp, type Live, prepare, renewOps, signerKey } from "./reclaim.ts";

const net = NETWORKS.testnet;
const account = Keypair.random().publicKey();
const sponsor = Keypair.random();
const usdc = { code: "USDC", issuer: Keypair.random().publicKey() };

const armed = prepare(
  { account, sponsor: sponsor.publicKey(), sequence: "1000", assets: [usdc], validAfter: 2_000_000_000 },
  net,
);

const live = (over: Partial<Live> = {}): Live => ({
  sequence: "1000",
  xlm: 0n,
  lines: [{ asset: usdc, balance: 0n }],
  subentries: 2,
  signers: [signerKey(armed)],
  ...over,
});

describe("prepare", () => {
  const tx = TransactionBuilder.fromXDR(armed.envelope, net.passphrase) as Transaction;

  it("uses the next sequence number and only becomes valid after the dormancy period", () => {
    expect(tx.source).toBe(account);
    expect(tx.sequence).toBe("1001");
    expect(tx.timeBounds).toEqual({ minTime: "2000000000", maxTime: "0" });
  });

  it("removes the token lines, then closes the account into the sponsor", () => {
    expect(tx.operations.map((o) => o.type)).toEqual(["changeTrust", "accountMerge"]);
    expect(tx.operations[1]).toMatchObject({ destination: sponsor.publicKey() });
    expect(tx.signatures).toHaveLength(0);
    expect(armed.hash).toBe(Buffer.from(tx.hash()).toString("hex"));
  });
});

describe("armOps", () => {
  it("adds the reclaim's hash as a signer, with the sponsor paying its reserve", () => {
    const [begin, set, end] = armOps(armed).map((o) => Operation.fromXDRObject(o));
    expect(begin).toMatchObject({ type: "beginSponsoringFutureReserves", source: sponsor.publicKey(), sponsoredId: account });
    expect(set).toMatchObject({ type: "setOptions", source: account, signer: { weight: 255 } });
    expect(end).toMatchObject({ type: "endSponsoringFutureReserves", source: account });
  });

  it("renews inside the user's own transaction, dropping the stale approval", () => {
    const next = prepare({ ...armed, sequence: "1001" }, net);
    const ops = renewOps(armed, next).map((o) => Operation.fromXDRObject(o));
    expect(ops.map((o) => o.type)).toEqual(["setOptions", "beginSponsoringFutureReserves", "setOptions", "endSponsoringFutureReserves"]);
    expect(ops[0]).toMatchObject({ signer: { weight: 0 } });
    expect(next.hash).not.toBe(armed.hash);
    expect(renewOps(null, next)).toHaveLength(3);
  });

  it("can be withdrawn", () => {
    expect(Operation.fromXDRObject(disarmOp(armed))).toMatchObject({ type: "setOptions", source: account, signer: { weight: 0 } });
  });
});

describe("check", () => {
  const later = 2_000_000_001;

  it("passes a dormant, empty account once the time has come", () => {
    expect(check(armed, live(), later)).toEqual({ ok: true });
  });

  it("refuses for each reason the reclaim must not run", () => {
    const why = (l: Live | null, now = later) => {
      const v = check(armed, l, now);
      return v.ok ? "ok" : v.reason;
    };
    expect(why(null)).toMatch(/already closed/);
    expect(why(live({ signers: [] }))).toMatch(/hasn't approved/);
    expect(why(live({ sequence: "1001" }))).toMatch(/used since/);
    expect(why(live(), 1_999_999_999)).toMatch(/dormant long enough/);
    expect(why(live({ lines: [{ asset: usdc, balance: 1n }] }))).toMatch(/token balance/);
    expect(why(live({ lines: [{ asset: { code: "X", issuer: usdc.issuer }, balance: 0n }] }))).toMatch(/doesn't cover/);
    expect(why(live({ subentries: 3 }))).toMatch(/other entries/);
    expect(why(live({ xlm: 5_0000000n }))).toMatch(/XLM of its own/);
  });
});

describe("bumped", () => {
  it("has the sponsor pay the fee and leaves the reclaim itself unsigned", () => {
    const fb = bumped(armed, sponsor, net, 500);
    expect(fb.feeSource).toBe(sponsor.publicKey());
    expect(fb.signatures).toHaveLength(1);
    expect(fb.innerTransaction.signatures).toHaveLength(0);
    expect(Buffer.from(fb.innerTransaction.hash()).toString("hex")).toBe(armed.hash);
  });
});

