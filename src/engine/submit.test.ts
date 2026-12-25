import { describe, expect, it } from "vitest";
import { explain } from "./submit.ts";

describe("explain", () => {
  it("says the common failures plainly", () => {
    expect(explain({ transaction: "tx_bad_seq" })).toMatch(/changed since it was scanned/);
    expect(explain({ transaction: "tx_failed", operations: ["op_success", "op_under_dest_min"] })).toMatch(/price moved/);
    expect(explain({ transaction: "tx_failed", operations: ["op_weird"] })).toBe(
      "The network refused the transaction (tx_failed, op_weird).",
    );
    expect(explain({})).toMatch(/unknown reason/);
  });
});
