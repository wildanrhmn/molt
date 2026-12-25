import type { Predicate } from "./types.ts";

/**
 * Whether a claim predicate holds at `now` (unix seconds). Core turns relative predicates into
 * absolute ones when a balance is created, so rel_before never shows up on a live balance.
 */
export function holds(p: Predicate, now: number): boolean {
  if ("unconditional" in p) return true;
  if ("and" in p) return p.and.every((q) => holds(q, now));
  if ("or" in p) return p.or.some((q) => holds(q, now));
  if ("not" in p) return !holds(p.not, now);
  if ("abs_before" in p) {
    const before = p.abs_before_epoch ? Number(p.abs_before_epoch) : Date.parse(p.abs_before) / 1000;
    return now < before;
  }
  return false;
}

export function claimableBy(
  claimants: { destination: string; predicate: Predicate }[],
  address: string,
  now: number,
) {
  return claimants.some((c) => c.destination === address && holds(c.predicate, now));
}
