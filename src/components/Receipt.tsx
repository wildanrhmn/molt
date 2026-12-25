import type { Network } from "../engine/network.ts";
import { type AccountState, minimumBalance } from "../engine/types.ts";
import { txLink } from "../hooks/useFree.ts";
import { plural, xlm } from "../lib/format.ts";
import { Pill } from "../ui/Pill.tsx";
import s from "./Receipt.module.css";

const spendable = (a: AccountState) => {
  const v = a.xlm - minimumBalance(a);
  return v > 0n ? v : 0n;
};

export function Receipt({ net, before, after, hashes, onRescan }: { net: Network; before: AccountState; after: AccountState; hashes: string[]; onRescan: () => void }) {
  const freed = minimumBalance(before) - minimumBalance(after);
  return (
    <section className={s.receipt}>
      <p className={s.kicker}>Done</p>
      <h2>
        <span>{xlm(freed > 0n ? freed : 0n)} XLM</span> unlocked.
      </h2>
      <dl className={s.nums}>
        <div>
          <dt>Could spend</dt>
          <dd>{xlm(spendable(before))}</dd>
        </div>
        <div>
          <dt>Can spend now</dt>
          <dd>{xlm(spendable(after))}</dd>
        </div>
        <div>
          <dt>Entries</dt>
          <dd>
            {before.subentries} → {after.subentries}
          </dd>
        </div>
      </dl>
      <ol className={s.txs}>
        {hashes.map((h, i) => (
          <li key={h}>
            <span>Transaction {i + 1}</span>
            <a href={txLink(net, h)} target="_blank" rel="noreferrer">
              <code>{h.slice(0, 10)}…{h.slice(-6)}</code> ↗
            </a>
          </li>
        ))}
      </ol>
      <div className={s.foot}>
        <span>{plural(hashes.length, "transaction")} on the {net.name === "mainnet" ? "Stellar network" : "Stellar testnet"}</span>
        <Pill tone="ghost" onClick={onRescan}>
          Scan again
        </Pill>
      </div>
    </section>
  );
}
