import { describe, expect, it } from "vitest";
import { claimableBy, holds } from "./predicate.ts";

const before = (t: number) => ({ abs_before: new Date(t * 1000).toISOString(), abs_before_epoch: String(t) });

describe("claim predicates", () => {
  it("evaluates time windows", () => {
    expect(holds({ unconditional: true }, 100)).toBe(true);
    expect(holds(before(200), 100)).toBe(true);
    expect(holds(before(200), 200)).toBe(false);
    expect(holds({ not: before(200) }, 250)).toBe(true);
    expect(holds({ and: [{ not: before(100) }, before(300)] }, 200)).toBe(true);
    expect(holds({ or: [before(50), { not: before(400) }] }, 200)).toBe(false);
  });

  it("falls back to the ISO time when the epoch is missing", () => {
    expect(holds({ abs_before: "2030-01-01T00:00:00Z" }, 1_800_000_000)).toBe(true);
  });

  it("only counts the right claimant", () => {
    const claimants = [
      { destination: "GA", predicate: { unconditional: true } as const },
      { destination: "GB", predicate: { not: before(500) } },
    ];
    expect(claimableBy(claimants, "GB", 400)).toBe(false);
    expect(claimableBy(claimants, "GB", 600)).toBe(true);
    expect(claimableBy(claimants, "GC", 600)).toBe(false);
  });
});
