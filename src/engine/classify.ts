import type { Quote } from "./market.ts";
import { pool } from "./market.ts";
import { claimableBy } from "./predicate.ts";
import {
  type AccountState,
  type AnyAsset,
  type AssetRef,
  BASE_RESERVE,
  type ClaimableBalance,
  type Offer,
  type Trustline,
  assetKey,
} from "./types.ts";

/** Below this, a sale isn't a market: 0.01 XLM for the whole balance. */
export const DUST = 100_000n;
/** Most claims that fit in one item, leaving room in a 100-op transaction. */
const CLAIMS_PER_ITEM = 80;

export type Action =
  | { type: "remove"; asset: AssetRef; cancels: Offer[] }
  | { type: "burn"; asset: AssetRef; amount: bigint; cancels: Offer[] }
  | { type: "sell"; asset: AssetRef; amount: bigint; minXlm: bigint; path: AssetRef[]; cancels: Offer[] }
  | { type: "cancel"; offer: Offer }
  | { type: "unset"; name: string }
  | { type: "claim"; asset: AnyAsset; ids: string[]; trust: boolean };

export type Group = "junk" | "empty" | "valued" | "waiting" | "expired" | "orders" | "data";

export interface Item {
  id: string;
  group: Group;
  label: string;
  reason: string;
  action: Action;
  /** Reserve this returns to the account. Negative when it adds a trustline. */
  frees: bigint;
  /** What lands in the balance besides reserve. */
  gain?: { asset: AnyAsset; amount: bigint };
  on: boolean;
}

/** Things that hold reserve that Molt leaves alone, with why. */
export interface Held {
  label: string;
  reason: string;
  locked: bigint;
}

export interface Lookups {
  flagged: (issuer: string) => boolean;
  issuerExists: (issuer: string) => Promise<boolean>;
  quote: (asset: AssetRef, amount: bigint) => Promise<Quote | null>;
  /** Unix seconds. */
  now: number;
}

export interface Plan {
  items: Item[];
  held: Held[];
  /** Spam claimable balances sent to the account; they cost it nothing and are ignored. */
  spam: number;
}

/** What the account pays reserve for, skipping entries someone else sponsors. */
const own = (address: string, sponsor?: string) => (!sponsor || sponsor === address ? BASE_RESERVE : 0n);

const touches = (o: Offer, a: AssetRef) =>
  [o.selling, o.buying].some((x) => x !== "native" && x.code === a.code && x.issuer === a.issuer);

const assetLabel = (a: AnyAsset) => (a === "native" ? "XLM" : a.code);

export async function classify(s: AccountState, look: Lookups): Promise<Plan> {
  const items: Item[] = [];
  const held: Held[] = [];
  const me = s.address;

  // Only payments worth having: XLM, or a token that sells for something. Airdrop spam would
  // cost a trustline each to claim, so it's counted and left where it is.
  const ready = groupClaims(
    s.incoming.filter(
      (c) =>
        c.sponsor !== me &&
        !(c.asset !== "native" && look.flagged(c.asset.issuer)) &&
        claimableBy(c.claimants, me, look.now),
    ),
  );
  const worth = await pool(ready, 6, async (g) =>
    g.asset === "native" ? true : ((await look.quote(g.asset, g.amount))?.xlm ?? 0n) >= DUST,
  );
  const waiting = ready.filter((_, i) => worth[i]);
  const waitingAssets = new Set(waiting.map((w) => assetKey(w.asset)));

  const issuers = [...new Set(s.trustlines.map((t) => t.asset.issuer).filter((i) => !look.flagged(i)))];
  const exists = new Map(
    await pool(issuers, 6, async (i) => [i, await look.issuerExists(i)] as const),
  );

  const offersTaken = new Set<string>();
  const cancelsFor = (a: AssetRef) => {
    const list = s.offers.filter((o) => touches(o, a));
    list.forEach((o) => offersTaken.add(o.id));
    return list;
  };
  const offerReserve = (list: Offer[]) => list.reduce((n, o) => n + own(me, o.sponsor), 0n);

  const lines = await pool(s.trustlines, 6, async (t) => ({ t, verdict: await judge(t) }));

  async function judge(t: Trustline) {
    if (look.flagged(t.asset.issuer)) return { kind: "junk" as const, reason: "Flagged as a scam issuer" };
    if (!exists.get(t.asset.issuer)) return { kind: "junk" as const, reason: "Its issuer closed their account" };
    const probe = t.balance > 0n ? t.balance : 10_000_000n;
    const quote = await look.quote(t.asset, probe);
    if (t.balance === 0n) return quote ? { kind: "tradable" as const } : { kind: "dead" as const };
    if (!quote) return { kind: "junk" as const, reason: "Nobody buys it" };
    if (quote.xlm < DUST) return { kind: "junk" as const, reason: "Worth under 0.01 XLM" };
    return { kind: "valued" as const, quote };
  }

  for (const { t, verdict } of lines) {
    const key = assetKey(t.asset);
    if (t.balance > 0n && !t.authorized) {
      held.push({ label: t.asset.code, reason: "Frozen by its issuer, so it can't be removed", locked: own(me, t.sponsor) });
      continue;
    }
    if (waitingAssets.has(key)) continue;
    const cancels = cancelsFor(t.asset);
    const frees = own(me, t.sponsor) + offerReserve(cancels);
    const base = { id: `line:${key}`, label: t.asset.code, frees };

    if (t.balance === 0n) {
      const removable = verdict.kind !== "tradable";
      items.push({
        ...base,
        group: verdict.kind === "junk" ? "junk" : "empty",
        reason:
          verdict.kind === "junk"
            ? verdict.reason
            : removable
              ? "Empty, and nothing trades it"
              : "Empty. It still trades, so keep it if you expect more",
        action: { type: "remove", asset: t.asset, cancels },
        on: removable,
      });
    } else if (verdict.kind === "valued") {
      items.push({
        ...base,
        group: "valued",
        reason: "Has buyers. Sell it to XLM and drop it",
        action: {
          type: "sell",
          asset: t.asset,
          amount: t.balance,
          // 2% below the quote, so a small move doesn't sink the transaction.
          minXlm: (verdict.quote.xlm * 98n) / 100n,
          path: verdict.quote.path,
          cancels,
        },
        gain: { asset: "native", amount: verdict.quote.xlm },
        on: false,
      });
    } else {
      items.push({
        ...base,
        group: "junk",
        reason: verdict.kind === "junk" ? verdict.reason : "Nobody buys it",
        action: { type: "burn", asset: t.asset, amount: t.balance, cancels },
        on: true,
      });
    }
  }

  for (const w of waiting) {
    const trust = w.asset !== "native" && !s.trustlines.some((t) => assetKey(t.asset) === assetKey(w.asset));
    items.push({
      id: `claim:${w.ids[0]}`,
      group: "waiting",
      label: assetLabel(w.asset),
      reason: trust ? "Sent to you. Claiming adds it to your account" : "Sent to you and ready to claim",
      action: { type: "claim", asset: w.asset, ids: w.ids, trust },
      frees: trust ? -BASE_RESERVE : 0n,
      gain: { asset: w.asset, amount: w.amount },
      on: true,
    });
  }

  const reserveOf = (list: ClaimableBalance[]) =>
    list.reduce((n, c) => n + BigInt(c.claimants.length) * BASE_RESERVE, 0n);
  const pending = s.sent.filter((c) => !claimableBy(c.claimants, me, look.now));
  if (pending.length) {
    held.push({
      label: `${pending.length} sent payment${pending.length > 1 ? "s" : ""}`,
      reason: "You sent it and it hasn't been claimed yet",
      locked: reserveOf(pending),
    });
  }
  for (const g of groupClaims(s.sent.filter((c) => claimableBy(c.claimants, me, look.now)))) {
    const reserve = reserveOf(g.balances);
    const trust = g.asset !== "native" && !s.trustlines.some((t) => assetKey(t.asset) === assetKey(g.asset));
    items.push({
      id: `reclaim:${g.ids[0]}`,
      group: "expired",
      label: assetLabel(g.asset),
      reason: "You sent it, nobody claimed it, and it's yours to take back",
      action: { type: "claim", asset: g.asset, ids: g.ids, trust },
      frees: reserve - (trust ? BASE_RESERVE : 0n),
      gain: { asset: g.asset, amount: g.amount },
      on: true,
    });
  }

  for (const o of s.offers) {
    if (offersTaken.has(o.id)) continue;
    items.push({
      id: `offer:${o.id}`,
      group: "orders",
      label: `${assetLabel(o.selling)} → ${assetLabel(o.buying)}`,
      reason: "An open order on the exchange",
      action: { type: "cancel", offer: o },
      frees: own(me, o.sponsor),
      on: false,
    });
  }

  for (const d of s.data) {
    items.push({
      id: `data:${d.name}`,
      group: "data",
      label: d.name,
      reason: "A note stored on your account. Some apps read these",
      action: { type: "unset", name: d.name },
      frees: own(me, d.sponsor),
      on: false,
    });
  }

  if (s.poolShares) {
    held.push({
      label: `${s.poolShares} pool share${s.poolShares > 1 ? "s" : ""}`,
      reason: "Withdraw from the pool in the app you joined it with",
      locked: BigInt(s.poolShares) * BASE_RESERVE,
    });
  }

  const claimed = new Set(waiting.flatMap((w) => w.ids));
  const spam = s.incoming.filter((c) => c.sponsor !== me && !claimed.has(c.id)).length;
  return { items, held, spam };
}

interface ClaimGroup {
  asset: AnyAsset;
  ids: string[];
  amount: bigint;
  balances: ClaimableBalance[];
}

/** One item per asset, so a trustline is added once; split so no item outgrows a transaction. */
function groupClaims(list: ClaimableBalance[]): ClaimGroup[] {
  const by = new Map<string, ClaimableBalance[]>();
  for (const c of list) by.set(assetKey(c.asset), [...(by.get(assetKey(c.asset)) ?? []), c]);
  const out: ClaimGroup[] = [];
  for (const group of by.values()) {
    for (let i = 0; i < group.length; i += CLAIMS_PER_ITEM) {
      const balances = group.slice(i, i + CLAIMS_PER_ITEM);
      out.push({
        asset: balances[0].asset,
        ids: balances.map((c) => c.id),
        amount: balances.reduce((n, c) => n + c.amount, 0n),
        balances,
      });
    }
  }
  return out;
}
