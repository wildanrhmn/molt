import { StrKey } from "@stellar/stellar-sdk";
import { type FormEvent, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { GridLegend, ReserveGrid } from "../components/ReserveGrid.tsx";
import { Dock } from "../components/Dock.tsx";
import { Receipt } from "../components/Receipt.tsx";
import { Review } from "../components/Review.tsx";
import { batches } from "../engine/build.ts";
import { NETWORKS } from "../engine/network.ts";
import { type ScanResult, useScan } from "../hooks/useScan.ts";
import { useFree } from "../hooks/useFree.ts";
import { useTitle } from "../hooks/useTitle.ts";
import { plural, shortAddress, xlm } from "../lib/format.ts";
import { type Cell, cells, totals } from "../lib/tally.ts";
import { Pill } from "../ui/Pill.tsx";
import { Wordmark } from "../ui/Wordmark.tsx";
import s from "./Scan.module.css";

// Scanned on mainnet on 25 Dec 2026: 68.52 XLM held, 0.52 spendable, 131 entries Molt can drop.
const SAMPLE = "GDZZHU2UGUP3WZTJKDC2VW6ZZWKHURMMP4JUZFLOSJRUOXQAJ6D6V2C6";
const SAMPLE_CELLS: Cell[] = [...Array(2).fill("base"), ...Array(131).fill("free"), ...Array(3).fill("keep")];

function useNet() {
  const [params] = useSearchParams();
  return params.get("net") === "testnet" ? NETWORKS.testnet : NETWORKS.mainnet;
}

export function Scan() {
  const { address } = useParams();
  return (
    <div data-surface>
      <Nav narrow={!!address} />
      {address ? <Result key={address} address={address} /> : <Home />}
    </div>
  );
}

function Nav({ narrow }: { narrow: boolean }) {
  const net = useNet();
  return (
    <header className={s.nav} data-narrow={narrow || undefined}>
      <Link to="/" aria-label="Molt home">
        <Wordmark />
      </Link>
      {net.name === "testnet" && <span className={s.netTag}>Testnet</span>}
    </header>
  );
}

function AddressForm({ initial = "", compact }: { initial?: string; compact?: boolean }) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const [params] = useSearchParams();

  function submit(e: FormEvent) {
    e.preventDefault();
    const a = value.trim().toUpperCase();
    if (a.startsWith("M")) return setError("That's a muxed address. Use the G address it belongs to.");
    if (!StrKey.isValidEd25519PublicKey(a)) return setError("That isn't a Stellar address. They start with G and are 56 characters long.");
    setError(null);
    navigate({ pathname: `/scan/${a}`, search: params.toString() });
  }

  return (
    <form className={s.form} data-compact={compact || undefined} onSubmit={submit} noValidate>
      <div className={s.field}>
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Paste a Stellar address, G…"
          aria-label="Stellar address"
          aria-invalid={!!error || undefined}
          spellCheck={false}
          autoComplete="off"
        />
        <Pill type="submit">Scan</Pill>
      </div>
      {error && <p className={s.error} role="alert">{error}</p>}
    </form>
  );
}

function Home() {
  useTitle();
  return (
    <main className={s.hero}>
      <div className={s.copy}>
        <h1>
          Get back the XLM
          <br />
          your account can't spend.
        </h1>
        <p className={s.lead}>
          Every token on a Stellar account locks 0.5 XLM, the scam ones you never asked for included. Molt finds the
          dead weight and frees that XLM in as few signatures as it takes.
        </p>
        <AddressForm />
        <p className={s.fine}>
          Looking is read-only. No wallet needed. No junk of your own? <Link to="/demo">Try a test account</Link>.
        </p>
      </div>
      <figure className={s.sample}>
        <figcaption>A real account, scanned 25 Dec</figcaption>
        <dl className={s.sampleNums}>
          <div>
            <dt>Holds</dt>
            <dd>68.52 XLM</dd>
          </div>
          <div>
            <dt>Can spend</dt>
            <dd>0.52 XLM</dd>
          </div>
        </dl>
        <ReserveGrid cells={SAMPLE_CELLS} />
        <p className={s.sampleFoot}>
          <span>
            Molt frees <b>65.50 XLM</b> of it
          </span>
          <Link to={`/scan/${SAMPLE}`}>Scan it live</Link>
        </p>
      </figure>
    </main>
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
