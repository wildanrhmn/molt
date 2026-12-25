import { Keypair } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { batches, opsFor } from "./build.ts";
import { type Lookups, classify } from "./classify.ts";
import type { AccountState, AssetRef, ClaimableBalance, Trustline } from "./types.ts";

const addr = () => Keypair.random().publicKey();
const me = addr();
const scam = addr();
const gone = addr();
const real = addr();
const dead = addr();
const NOW = 1_800_000_000;

const line = (asset: AssetRef, balance = 0n, extra: Partial<Trustline> = {}): Trustline => ({
  asset,
  balance,
  buyingLiabilities: 0n,
  sellingLiabilities: 0n,
  authorized: true,
  ...extra,
});

const cb = (id: string, asset: ClaimableBalance["asset"], amount: bigint, sponsor: string, claimants: ClaimableBalance["claimants"]): ClaimableBalance => ({
  id,
  asset,
  amount,
  sponsor,
  claimants,
});

function account(over: Partial<AccountState> = {}): AccountState {
  return {
    address: me,
    xlm: 100_000_000n,
    subentries: 0,
    numSponsoring: 0,
    numSponsored: 0,
    trustlines: [],
    poolShares: 0,
    incoming: [],
    sent: [],
    offers: [],
    data: [],
    ...over,
  };
}

const look: Lookups = {
  flagged: (i) => i === scam,
  issuerExists: async (i) => i !== gone,
  quote: async (a, amount) => {
    if (a.issuer === real) return { xlm: amount * 2n, path: [] };
    if (a.code === "DUST") return { xlm: 10n, path: [] };
    return null;
  },
  reach: async (assets) => {
    const out = new Map<string, bigint>();
    for (const a of assets) {
      if (a.issuer === real) out.set(`${a.code}:${a.issuer}`, 1n);
      if (a.code === "DUST") out.set(`${a.code}:${a.issuer}`, 10_000_0000000n);
    }
    return out;
  },
  now: NOW,
};

describe("classify", () => {
  it("sorts trustlines by what they are", async () => {
    const plan = await classify(
      account({
        trustlines: [
          line({ code: "SCAM", issuer: scam }, 500_0000000n),
          line({ code: "GHOST", issuer: gone }, 1_0000000n),
          line({ code: "NOBID", issuer: dead }, 3_0000000n),
          line({ code: "DUST", issuer: dead }, 3_0000000n),
          line({ code: "EMPTY", issuer: dead }),
          line({ code: "USDX", issuer: real }),
          line({ code: "GOLD", issuer: real }, 10_0000000n),
        ],
      }),
      look,
    );
    const by = Object.fromEntries(plan.items.map((i) => [i.label, i]));
    expect(by.SCAM).toMatchObject({ group: "junk", on: true, action: { type: "burn" } });
    expect(by.GHOST).toMatchObject({ group: "junk", on: true, reason: "Its issuer closed their account" });
    expect(by.NOBID).toMatchObject({ group: "junk", on: true, reason: "Nobody buys it" });
    expect(by.DUST).toMatchObject({ group: "junk", on: true, reason: "Worth under 0.01 XLM" });
    expect(by.EMPTY).toMatchObject({ group: "empty", on: true, action: { type: "remove" } });
    expect(by.USDX).toMatchObject({ group: "empty", on: false });
    expect(by.GOLD).toMatchObject({ group: "valued", on: false, action: { type: "sell", minXlm: 19_6000000n } });
    expect(plan.items.every((i) => i.frees === 5_000_000n)).toBe(true);
  });

  it("never touches a frozen balance and counts reserve someone else pays as nothing", async () => {
    const plan = await classify(
      account({
        trustlines: [
          line({ code: "LOCK", issuer: scam }, 1n, { authorized: false }),
          line({ code: "GIFT", issuer: scam }, 0n, { sponsor: addr() }),
        ],
      }),
      look,
    );
    expect(plan.held).toEqual([expect.objectContaining({ label: "LOCK" })]);
    expect(plan.items.map((i) => [i.label, i.frees])).toEqual([["GIFT", 0n]]);
  });

  it("cancels a trustline's orders with it", async () => {
    const usd = { code: "USDX", issuer: real };
    const plan = await classify(
      account({
        trustlines: [line({ code: "SCAM", issuer: scam }, 5n, { sellingLiabilities: 5n })],
        offers: [
          { id: "1", selling: { code: "SCAM", issuer: scam }, buying: "native", amount: 5n },
          { id: "2", selling: "native", buying: usd, amount: 5n },
        ],
      }),
      look,
    );
    const scamItem = plan.items.find((i) => i.label === "SCAM")!;
    expect(scamItem.frees).toBe(10_000_000n);
    expect(scamItem.action).toMatchObject({ cancels: [{ id: "1" }] });
    expect(plan.items.filter((i) => i.group === "orders").map((i) => i.id)).toEqual(["offer:2"]);
  });

  it("claims what is waiting, skips spam, and takes back expired sends", async () => {
    const usd = { code: "USDX", issuer: real };
    const after = (t: number) => ({ not: { abs_before: "", abs_before_epoch: String(t) } });
    const plan = await classify(
      account({
        incoming: [
          cb("a", usd, 10_0000000n, addr(), [{ destination: me, predicate: { unconditional: true } }]),
          cb("b", usd, 5_0000000n, addr(), [{ destination: me, predicate: { unconditional: true } }]),
          cb("c", { code: "SCAM", issuer: scam }, 1n, addr(), [{ destination: me, predicate: { unconditional: true } }]),
          cb("d", "native", 1n, addr(), [{ destination: me, predicate: after(NOW + 60) }]),
          cb("g", { code: "AIRDROP", issuer: dead }, 9_000_0000000n, addr(), [{ destination: me, predicate: { unconditional: true } }]),
        ],
        sent: [
          cb("e", "native", 7_0000000n, me, [
            { destination: addr(), predicate: { unconditional: true } },
            { destination: me, predicate: after(NOW - 60) },
          ]),
          cb("f", "native", 1n, me, [{ destination: addr(), predicate: { unconditional: true } }]),
        ],
      }),
      look,
    );
    const claim = plan.items.find((i) => i.group === "waiting")!;
    expect(claim).toMatchObject({ action: { ids: ["a", "b"], trust: true }, frees: -5_000_000n, gain: { amount: 15_0000000n } });
    const back = plan.items.find((i) => i.group === "expired")!;
    expect(back).toMatchObject({ frees: 10_000_000n, gain: { asset: "native", amount: 7_0000000n }, on: true });
    expect(plan.items.some((i) => i.label === "AIRDROP")).toBe(false);
    expect(plan.spam).toBe(3);
    expect(plan.held.map((h) => h.reason)).toEqual(["You sent it and it hasn't been claimed yet"]);
  });

  it("keeps a trustline that has a payment waiting", async () => {
    const usd = { code: "USDX", issuer: real };
    const plan = await classify(
      account({
        trustlines: [line(usd)],
        incoming: [cb("a", usd, 1_0000000n, addr(), [{ destination: me, predicate: { unconditional: true } }])],
      }),
      look,
    );
    expect(plan.items.map((i) => i.group)).toEqual(["waiting"]);
    expect(plan.items[0].action).toMatchObject({ trust: false });
  });
});

describe("progress", () => {
  it("reports flagged tokens before any lookup finishes", async () => {
    const seen: [number, number][] = [];
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const slow: Lookups = { ...look, reach: async (a) => (await gate, look.reach(a)) };
    const done = classify(
      account({ trustlines: [line({ code: "SCAM", issuer: scam }), line({ code: "NOBID", issuer: dead }, 1n)] }),
      slow,
      (p, pending) => seen.push([p.items.length, pending]),
    );
    await new Promise((r) => setTimeout(r, 0));
    expect(seen.at(-1)).toEqual([1, 1]);
    release();
    await done;
    expect(seen.at(-1)).toEqual([2, 0]);
  });
});

describe("batches", () => {
  it("packs into transactions of at most 100 operations, sells on their own", async () => {
    const lines = Array.from({ length: 120 }, (_, n) => line({ code: `J${n}`, issuer: scam }));
    const plan = await classify(
      account({ trustlines: [...lines, line({ code: "GOLD", issuer: real }, 10_0000000n)] }),
      look,
    );
    plan.items.find((i) => i.label === "GOLD")!.on = true;
    const out = batches(plan.items, me);
    expect(out.map((b) => b.ops.length)).toEqual([100, 20, 2]);
    expect(out[2].items.map((i) => i.label)).toEqual(["GOLD"]);
    expect(out[0].frees).toBe(100n * 5_000_000n);
  });

  it("adds the fee as one payment per transaction", async () => {
    const plan = await classify(account({ trustlines: [line({ code: "J", issuer: scam })] }), look);
    const out = batches(plan.items, me, { bps: 1000, to: real });
    expect(out[0].cut).toBe(500_000n);
    expect(out[0].ops).toHaveLength(2);
  });

  it("burns by paying the issuer, then drops the line", () => {
    const ops = opsFor({ type: "burn", asset: { code: "SCAM", issuer: scam }, amount: 5n, cancels: [] }, me);
    expect(ops.map((o) => o.body.type)).toEqual(["payment", "changeTrust"]);
  });
});
