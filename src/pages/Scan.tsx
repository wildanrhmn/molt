import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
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
import { cells, totals } from "../lib/tally.ts";
import { Pill } from "../ui/Pill.tsx";
import s from "./Scan.module.css";

export function Scan() {
  const { address = "" } = useParams();
  return (
    <div data-surface>
      <Nav narrow />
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
      <AddressForm initial={address} compact />
      {status.phase === "ready" ? (
        <Ready key={status.result.at} address={address} result={status.result} onRescan={() => setAttempt((n) => n + 1)} />
      ) : (
        <section className={s.summary}>
          <p className={s.who}>
            Account <code>{shortAddress(address)}</code>
          </p>
          {status.phase === "error" ? (
            <div className={s.failed}>
              <h2>{status.message}</h2>
              <Pill tone="ghost" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </Pill>
            </div>
          ) : (
            <>
              <h2 className={s.reading}>Reading the account</h2>
              <div className={s.bar} data-wait />
            </>
          )}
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
    return <Receipt net={net} before={state} after={status.after} hashes={status.hashes} onRescan={onRescan} />;
  }
  const locked = status.phase === "working";

  return (
    <>
      <section className={s.summary}>
        <p className={s.who}>
          Account <code>{shortAddress(address)}</code>
          <span>{plural(state.trustlines.length, "token")} · {plural(state.subentries, "entry", "entries")}</span>
        </p>
        <dl className={s.nums}>
          <div>
            <dt>In this account</dt>
            <dd>{xlm(t.balance)}</dd>
          </div>
          <div>
            <dt>You can spend</dt>
            <dd>{xlm(t.spendable)}</dd>
          </div>
          <div data-after>
            <dt>After Molt</dt>
            <dd>{xlm(after)}</dd>
          </div>
        </dl>
        <ReserveGrid cells={grid} />
        <GridLegend />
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
