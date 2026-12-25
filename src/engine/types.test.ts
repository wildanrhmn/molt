import { describe, expect, it } from "vitest";
import { fromStroops, minimumBalance, toStroops } from "./types.ts";

describe("amounts", () => {
  it("round-trips stroops", () => {
    expect(toStroops("12.3456789")).toBe(123456789n);
    expect(toStroops("5")).toBe(50000000n);
    expect(toStroops("0.1")).toBe(1000000n);
    expect(fromStroops(123456789n)).toBe("12.3456789");
    expect(fromStroops(5n)).toBe("0.0000005");
  });

  it("rejects what isn't an amount", () => {
    expect(() => toStroops("1.23456789")).toThrow();
    expect(() => toStroops("-1")).toThrow();
  });

  it("counts reserve like core does", () => {
    expect(minimumBalance({ subentries: 0, numSponsoring: 0, numSponsored: 0 })).toBe(10000000n);
    expect(minimumBalance({ subentries: 6, numSponsoring: 2, numSponsored: 1 })).toBe(45000000n);
  });
});
