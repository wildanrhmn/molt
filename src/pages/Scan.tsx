import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AddressForm } from "../components/AddressForm.tsx";
import { Nav } from "../components/Nav.tsx";
import { GridLegend, ReserveGrid } from "../components/ReserveGrid.tsx";
import { Dock } from "../components/Dock.tsx";
import { Receipt } from "../components/Receipt.tsx";
import { Review } from "../components/Review.tsx";
import { batches } from "../engine/build.ts";
import { type ScanResult, useScan } from "../hooks/useScan.ts";
import { useFree } from "../hooks/useFree.ts";
import { useNet } from "../hooks/useNet.ts";
import { useTitle } from "../hooks/useTitle.ts";
import { plural, shortAddress, xlm } from "../lib/format.ts";
import { type Cell, cells, totals } from "../lib/tally.ts";
import { testSigner } from "../lib/wallet.ts";
import { Pill } from "../ui/Pill.tsx";
import s from "./Scan.module.css";

const WAITING: Cell[] = Array(64).fill("keep");

const explorer = (net: string, address: string) =>
  `https://stellar.expert/explorer/${net === "mainnet" ? "public" : "testnet"}/account/${address}`;

const clock = (at: number) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export function Scan() {
  const { address = "" } = useParams();
  return (
    <div data-surface>
      <Nav narrow center={<AddressForm key={address} initial={address} compact />} />
      <Result key={address} address={address} />
    </div>
  );
}

function Result({ address }: { address: string }) {
  const net = useNet();
  const [attempt, setAttempt] = useState(0);
  const status = useScan(net, address, attempt);
  useTitle(shortAddress(address));

  return (
    <main className={s.result}>
      {status.phase === "ready" ? (
        <Ready key={status.result.at} address={address} result={status.result} onRescan={() => setAttempt((n) => n + 1)} />
      ) : status.phase === "error" ? (
        <section className={s.summary}>
          <p className={s.who}>
            <code>{shortAddress(address)}</code>
          </p>
          <div className={s.failed}>
            <h2>{status.message}</h2>
            {status.retry && (
              <Pill tone="ghost" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </Pill>
            )}
          </div>
        </section>
      ) : (
        <section className={s.summary} aria-busy="true">
          <p className={s.who}>
            <code>{shortAddress(address)}</code>
            <span>Reading straight from the Stellar network</span>
          </p>
          <div className={s.leadRow}>
            <div className={s.lead}>
              <span className={s.k}>Molt can free</span>
              <span className={s.ghost} />
            </div>
          </div>
          <div className={s.gridWrap}>
            <ReserveGrid cells={WAITING} loading />
          </div>
        </section>
      )}
    </main>
  );
}

function Ready({ address, result, onRescan }: { address: string; result: ScanResult; onRescan: () => void }) {
  const { state, plan } = result;
  const net = useNet();
  const { status, connect, free } = useFree(net, address);
  // Choices the user made; everything else follows the item's default, including items still arriving.
  const [picked, setPicked] = useState<Map<string, boolean>>(() => new Map());
  const on = useMemo(() => new Set(plan.items.filter((i) => picked.get(i.id) ?? i.on).map((i) => i.id)), [plan, picked]);
  const [checking] = useState(result.pending);
  const t = useMemo(() => totals(state, plan, on), [state, plan, on]);
  const grid = useMemo(() => cells(state, plan, on), [state, plan, on]);
  const signatures = useMemo(() => batches(t.chosen, address).length, [t.chosen, address]);
  const after = t.spendable + t.frees + t.gains;

  function change(ids: string[], value: boolean) {
    setPicked((prev) => {
      const next = new Map(prev);
      ids.forEach((id) => next.set(id, value));
      return next;
    });
  }

  const pending = result.pending;
  const clean = pending === 0 && plan.items.length === 0;

  if (status.phase === "done") {
    return (
      <Receipt net={net} before={state} after={status.after} hashes={status.hashes} test={!!testSigner(net, address)} onRescan={onRescan} />
    );
  }
  const locked = status.phase === "working";

  return (
    <>
      <section className={s.summary}>
        <header className={s.head}>
          <p className={s.who}>
            <code>{shortAddress(address)}</code>
            <span>
              {plural(state.trustlines.length, "token")} · {plural(state.subentries, "entry", "entries")}
            </span>
          </p>
          <p className={s.meta}>
            <span>Scanned {clock(result.at)}</span>
            <button type="button" onClick={onRescan} disabled={locked}>
              Scan again
            </button>
            <a href={explorer(net.name, address)} target="_blank" rel="noreferrer">
              Explorer ↗
            </a>
          </p>
        </header>

        <div className={s.leadRow}>
          <div className={s.lead}>
            <span className={s.k}>{pending > 0 ? "Molt can free, so far" : "Molt can free"}</span>
            <span className={s.big} data-zero={t.frees === 0n || undefined}>
              {xlm(t.frees)}
              <small>XLM</small>
            </span>
            {t.gains > 0n && <span className={s.plus}>+{xlm(t.gains)} XLM from sales and claims</span>}
          </div>
          {t.chosen.length > 0 && (
            <p className={s.aside}>
              {plural(t.chosen.length, "change")},
              <br />
              {plural(signatures, "signature")}.
            </p>
          )}
        </div>

        <dl className={s.nums}>
          <div>
            <dt>Holds</dt>
            <dd>{xlm(t.balance)}</dd>
          </div>
          <div>
            <dt>Can spend now</dt>
            <dd>{xlm(t.spendable)}</dd>
          </div>
          <div data-after>
            <dt>After Molt</dt>
            <dd>{xlm(after)}</dd>
          </div>
        </dl>

        <div className={s.gridWrap}>
          <ReserveGrid cells={grid} />
          <GridLegend />
        </div>

        {pending > 0 && (
          <div className={s.checking}>
            <span>Checking {plural(pending, "more token")} for buyers</span>
            <div className={s.bar}>
              <i style={{ width: `${Math.max(4, (1 - pending / Math.max(checking, pending)) * 100)}%` }} />
            </div>
          </div>
        )}
      </section>

      {result.capped && (
        <p className={s.capped} role="note">
          This account has more than 2,000 open orders or payments waiting. Molt read the first 2,000 of each. Free
          these, then scan again to see the rest.
        </p>
      )}

      {clean ? (
        <section className={s.clean}>
          <h2>Nothing to free here.</h2>
          <p>Every entry on this account is either in use or not Molt's to remove.</p>
          <p className={s.next}>
            <Link to={{ pathname: "/scan", search: net.name === "testnet" ? "net=testnet" : "" }}>Scan another account</Link>
            <span aria-hidden="true">·</span>
            <Link to="/demo">Try it on a test account</Link>
          </p>
        </section>
      ) : (
        <fieldset className={s.review} disabled={locked}>
          <Review items={plan.items} on={on} onChange={change} />
        </fieldset>
      )}

      {(plan.held.length > 0 || plan.spam > 0) && (
        <section className={s.notes}>
          <h3>Left alone</h3>
          <ul>
            {plan.held.map((h) => (
              <li key={h.label + h.reason}>
                <b>{h.label}</b> {h.reason}. Holds {xlm(h.locked)} XLM.
              </li>
            ))}
            {plan.spam > 0 && (
              <li>
                <b>{plural(plan.spam, "unclaimed payment")}</b> of worthless tokens sent to this account. They cost it
                nothing, and claiming them would.
              </li>
            )}
          </ul>
          <p className={s.source}>
            Scam issuers come from the Stellar Expert directory as of {result.flaggedAsOf}. Prices come from the Stellar
            DEX and AMMs at the time of the scan.
          </p>
        </section>
      )}

      {!clean && (
        <Dock totals={t} signatures={signatures} pending={pending} status={status} onConnect={connect} onFree={free} onRescan={onRescan} />
      )}
    </>
  );
}
