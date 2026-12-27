import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { reduceMotion } from "../effects/motion.ts";
import type { Network } from "../engine/network.ts";
import { type AccountState, BASE_RESERVE, minimumBalance } from "../engine/types.ts";
import { txLink } from "../hooks/useFree.ts";
import { money, useGlide } from "../hooks/useGlide.ts";
import { plural, shortAddress, xlm } from "../lib/format.ts";
import { mapColumns } from "../lib/tally.ts";
import { Pill, PillLink } from "../ui/Pill.tsx";
import s from "./Receipt.module.css";

const spendable = (a: AccountState) => {
  const v = a.xlm - minimumBalance(a);
  return v > 0n ? v : 0n;
};

interface Props {
  address: string;
  net: Network;
  before: AccountState;
  after: AccountState;
  hashes: string[];
  /** Signed with the demo's test key rather than the user's own wallet. */
  test: boolean;
  onRescan: () => void;
}

export function Receipt({ address, net, before, after, hashes, test, onRescan }: Props) {
  const lockedBefore = minimumBalance(before);
  const lockedAfter = minimumBalance(after);
  const freed = lockedBefore > lockedAfter ? lockedBefore - lockedAfter : 0n;
  // Anything spendable beyond the freed reserve came from sales and claims. Fees are a few hundred
  // stroops, so round to the cent rather than show 2.00 as 1.99.
  const extra = ((spendable(after) - spendable(before) - freed + 50_000n) / 100_000n) * 100_000n;
  const figure = useGlide(Number(freed) / 1e7);
  const [copied, setCopied] = useState(false);
  const [shed, setShed] = useState(reduceMotion);
  const home = net.name === "mainnet" ? "/scan" : "/scan?net=testnet";

  const total = Number(lockedBefore / BASE_RESERVE);
  const kept = Number(lockedAfter / BASE_RESERVE);

  // The squares that came back hold their colour for a beat, then shed.
  useEffect(() => {
    const t = setTimeout(() => setShed(true), 700);
    return () => clearTimeout(t);
  }, []);

  async function share() {
    const text = `Molt freed ${xlm(freed)} XLM on my Stellar account in ${plural(hashes.length, "transaction")}. ${location.origin}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <>
      <section className={s.board}>
        <p className={s.who}>
          <code>{shortAddress(address)}</code>
          <span>{net.name === "mainnet" ? "Stellar network" : "Stellar testnet"}</span>
        </p>

        <div className={s.lead}>
          <span className={s.k}>Molt freed</span>
          <span className={s.big}>
            {money(figure)}
            <small>XLM</small>
          </span>
          {extra > 0n && <span className={s.plus}>+{xlm(extra)} XLM from sales and claims</span>}
        </div>

        <div className={s.map}>
          <div
            className={s.squares}
            style={{ "--cols": mapColumns(total) } as React.CSSProperties}
            data-shed={shed || undefined}
            role="img"
            aria-label={`${total - kept} of ${total} squares of 0.5 XLM came back`}
          >
            {Array.from({ length: total }, (_, i) => (
              <i
                key={i}
                data-cell={i < 2 ? "base" : i < kept ? "keep" : "back"}
                style={{ "--i": Math.max(0, i - kept) } as React.CSSProperties}
              />
            ))}
          </div>
          <p className={s.caption}>
            Each square was 0.5 XLM held back. {plural(total - kept, "square")} came back.
          </p>
        </div>
      </section>

      <aside className={s.rail}>
        <h2 className={s.done}>Done</h2>
        <dl className={s.nums}>
          <div>
            <dt>Spendable</dt>
            <dd>
              <s>{xlm(spendable(before))}</s>
              <b data-up>{xlm(spendable(after))}</b>
            </dd>
          </div>
          <div>
            <dt>Held back</dt>
            <dd>
              <s>{xlm(lockedBefore)}</s>
              <b>{xlm(lockedAfter)}</b>
            </dd>
          </div>
        </dl>

        <ol className={s.txs} aria-label="Transactions">
          {hashes.map((h, i) => (
            <li key={h}>
              <span>Transaction {i + 1}</span>
              <a href={txLink(net, h)} target="_blank" rel="noreferrer">
                <code>
                  {h.slice(0, 6)}…{h.slice(-4)}
                </code>{" "}
                ↗
              </a>
            </li>
          ))}
        </ol>

        <div className={s.actions}>
          {test ? (
            <PillLink to="/scan" className={s.wide}>
              Now try your own account
            </PillLink>
          ) : (
            <Pill onClick={share} className={s.wide}>
              {copied ? "Copied" : "Copy a summary"}
            </Pill>
          )}
          <p>
            <button type="button" onClick={onRescan}>
              Scan again
            </button>
            {!test && <Link to={home}>Scan another account</Link>}
          </p>
        </div>
      </aside>
    </>
  );
}
