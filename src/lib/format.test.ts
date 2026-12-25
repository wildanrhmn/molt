import { describe, expect, it } from "vitest";
import { amount, plural, shortAddress, xlm } from "./format.ts";

describe("format", () => {
  it("prints XLM", () => {
    expect(xlm(5_000_000n)).toBe("0.50");
    expect(xlm(4_595_000_000n)).toBe("459.50");
    expect(xlm(12_345_678_9000000n)).toBe("12,345,678.90");
    expect(xlm(-5_000_000n)).toBe("−0.50");
    expect(xlm(1n, { max: 7 })).toBe("0.0000001");
  });

  it("trims token amounts", () => {
    expect(amount(25_0000000n)).toBe("25");
    expect(amount(9913_1009000n)).toBe("9,913");
    expect(amount(1_2664336n)).toBe("1.26");
    expect(amount(483900n)).toBe("0.04839");
  });

  it("shortens and counts", () => {
    expect(shortAddress("GDZZXZZOXWDFTA2MJM2IR2TIQIENR33R2BET2KOGAYKRAEFYQOAL6CQV")).toBe("GDZZ…6CQV");
    expect(plural(1, "signature")).toBe("1 signature");
    expect(plural(1200, "token")).toBe("1,200 tokens");
  });
});
