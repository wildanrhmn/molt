import { STROOPS } from "../engine/types.ts";

/** Stroops as XLM for reading: thousands commas, at most `max` decimals, trailing zeros kept to `min`. */
export function xlm(units: bigint, { max = 2, min = 2 } = {}): string {
  const neg = units < 0n;
  const v = neg ? -units : units;
  const drop = 10n ** BigInt(7 - max);
  const scaled = v / drop;
  const scale = 10n ** BigInt(max);
  const whole = (scaled / scale).toLocaleString("en-US");
  let frac = max ? (scaled % scale).toString().padStart(max, "0").replace(/0+$/, "") : "";
  if (frac.length < min) frac = frac.padEnd(min, "0");
  return `${neg ? "−" : ""}${whole}${frac ? `.${frac}` : ""}`;
}

/** A token amount, trimmed so dust doesn't print as a wall of digits. */
export function amount(units: bigint): string {
  return units >= 1000n * STROOPS ? xlm(units, { max: 0, min: 0 }) : xlm(units, { max: units < STROOPS ? 7 : 2, min: 0 });
}

export const shortAddress = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
