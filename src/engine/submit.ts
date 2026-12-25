import type { Network } from "./network.ts";

/** Fee per operation in stroops: what most recent transactions paid, within sane bounds. */
export async function feePerOp(net: Network): Promise<number> {
  const res = await fetch(`${net.horizon}/fee_stats`);
  if (!res.ok) return 1000;
  const stats = (await res.json()) as { last_ledger_base_fee: string; fee_charged: { p70: string } };
  const fee = Math.max(Number(stats.last_ledger_base_fee), Number(stats.fee_charged.p70));
  return Math.min(Math.max(fee, 100), 10_000);
}

export class Rejected extends Error {
  codes: { transaction?: string; operations?: string[] };
  constructor(codes: { transaction?: string; operations?: string[] }) {
    super(explain(codes));
    this.codes = codes;
  }
}

/** The network's result codes, said plainly. */
export function explain(codes: { transaction?: string; operations?: string[] }): string {
  const tx = codes.transaction;
  if (tx === "tx_bad_seq") return "The account changed since it was scanned. Scan it again and retry.";
  if (tx === "tx_too_late") return "The transaction waited too long to be signed. Try again.";
  if (tx === "tx_insufficient_balance" || tx === "tx_insufficient_fee")
    return "The account doesn't have enough spare XLM to pay the network fee.";
  if (tx === "tx_bad_auth") return "The signature doesn't match this account.";
  const op = codes.operations?.find((c) => c !== "op_success");
  if (op === "op_under_dest_min" || op === "op_too_few_offers")
    return "A sale's price moved since the scan. Scan again for a fresh price.";
  if (op === "op_not_authorized" || op === "op_src_not_authorized") return "A token's issuer has frozen it, so it can't move.";
  if (op === "op_does_not_exist") return "Something on the account was already removed. Scan it again.";
  if (op === "op_invalid_limit") return "A token still has a balance, so it can't be removed. Scan it again.";
  return `The network refused the transaction (${[tx, op].filter(Boolean).join(", ") || "unknown reason"}).`;
}

export async function submit(net: Network, signedXdr: string): Promise<string> {
  const res = await fetch(`${net.horizon}/transactions`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ tx: signedXdr }),
  });
  const body = (await res.json()) as {
    hash?: string;
    extras?: { result_codes?: { transaction?: string; operations?: string[] } };
  };
  if (res.ok && body.hash) return body.hash;
  throw new Rejected(body.extras?.result_codes ?? {});
}

export async function sequenceOf(net: Network, address: string): Promise<string> {
  const res = await fetch(`${net.horizon}/accounts/${address}`);
  if (!res.ok) throw new Error(`Horizon ${res.status} reading ${address}`);
  return ((await res.json()) as { sequence: string }).sequence;
}
