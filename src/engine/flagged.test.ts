import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseFlagged } from "./flagged.ts";

describe("flagged list", () => {
  it("reads the date and the accounts", () => {
    const { asOf, accounts } = parseFlagged("# 2026-12-25 source\nGAAA\nGBBB\n");
    expect(asOf).toBe("2026-12-25");
    expect([...accounts]).toEqual(["GAAA", "GBBB"]);
  });

  it("ships a real snapshot", () => {
    const { asOf, accounts } = parseFlagged(readFileSync("public/flagged.txt", "utf8"));
    expect(asOf).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(accounts.size).toBeGreaterThan(10_000);
    expect([...accounts].every((a) => /^G[A-Z2-7]{55}$/.test(a))).toBe(true);
  });
});
