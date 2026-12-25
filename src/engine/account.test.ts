import { afterEach, describe, expect, it, vi } from "vitest";
import { loadAccount } from "./account.ts";
import { NETWORKS } from "./network.ts";

const ME = "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7";

// A Horizon that has `offers` open orders and no claimable balances.
function horizon(offers: number) {
  vi.stubGlobal("fetch", async (input: string) => {
    const url = new URL(input);
    if (url.pathname.startsWith("/accounts/"))
      return Response.json({ id: ME, subentry_count: offers, balances: [{ asset_type: "native", balance: "500.0000000" }] });
    const from = Number(url.searchParams.get("cursor") ?? 0);
    const total = url.pathname === "/offers" ? offers : 0;
    const records = Array.from({ length: Math.max(0, Math.min(200, total - from)) }, (_, i) => ({
      id: String(from + i + 1),
      selling: { asset_type: "native" },
      buying: { asset_type: "credit_alphanum4", asset_code: "USDC", asset_issuer: ME },
      amount: "1.0000000",
    }));
    const next = new URL(url);
    next.searchParams.set("cursor", String(from + records.length));
    return Response.json({ _embedded: { records }, _links: { next: { href: next.toString() } } });
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("loadAccount", () => {
  it("reads every page when the account is under the cap", async () => {
    horizon(450);
    const { state, capped } = await loadAccount(NETWORKS.mainnet, ME, 2000);
    expect(state.offers).toHaveLength(450);
    expect(capped).toBe(false);
  });

  it("says so when a list runs past the cap", async () => {
    horizon(700);
    const { state, capped } = await loadAccount(NETWORKS.mainnet, ME, 400);
    expect(state.offers).toHaveLength(400);
    expect(capped).toBe(true);
  });

  it("isn't capped when the last page lands exactly on the cap", async () => {
    horizon(400);
    const { state, capped } = await loadAccount(NETWORKS.mainnet, ME, 400);
    expect(state.offers).toHaveLength(400);
    expect(capped).toBe(false);
  });
});
