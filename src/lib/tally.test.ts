import { describe, expect, it } from "vitest";
import type { Item, Plan } from "../engine/classify.ts";
import type { AccountState } from "../engine/types.ts";
import { squares, totals } from "./tally.ts";

const state = { xlm: 70_0000000n, subentries: 6, numSponsoring: 1, numSponsored: 0 } as AccountState;
const item = (id: string, frees: bigint, gain?: Item["gain"]) => ({ id, frees, gain }) as Item;
const plan: Plan = {
  items: [
    item("a", 10_000_000n),
    item("b", 5_000_000n),
    item("c", -5_000_000n, { asset: { code: "USDX", issuer: "G" }, amount: 25_0000000n }),
    item("d", 5_000_000n, { asset: "native", amount: 3_0000000n }),
  ],
  held: [{ label: "x", reason: "", locked: 5_000_000n }],
  spam: 0,
};

describe("tally", () => {
  it("lays the reserve out as squares, in review order", () => {
    const sq = squares(state, plan, new Set(["a", "d"]));
    expect(sq.map((q) => q.cell)).toEqual(["base", "base", "free", "free", "keep", "free", "held", "keep", "keep"]);
    expect(sq.map((q) => q.item?.id)).toEqual([undefined, undefined, "a", "a", "b", "d", undefined, undefined, undefined]);
  });

  it("adds up what comes back", () => {
    const t = totals(state, plan, new Set(["a", "c", "d"]));
    expect(t.spendable).toBe(65_5000000n);
    expect(t.frees).toBe(10_000_000n);
    expect(t.gains).toBe(3_0000000n);
    expect(t.tokens).toEqual([{ code: "USDX", amount: 25_0000000n }]);
  });
});
