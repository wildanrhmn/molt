import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Link, useParams } from "react-router-dom";
import { AccountMap } from "../components/AccountMap.tsx";
import { AddressForm } from "../components/AddressForm.tsx";
import { Dock } from "../components/Dock.tsx";
import { Nav } from "../components/Nav.tsx";
import { Receipt } from "../components/Receipt.tsx";
import { Sheet } from "../components/Sheet.tsx";
import { Switches } from "../components/Switches.tsx";
import { LeftAlone, Review } from "../components/Review.tsx";
import type { Group } from "../engine/classify.ts";
import { gsap, reduceMotion } from "../effects/motion.ts";
import { batches } from "../engine/build.ts";
import { useFree } from "../hooks/useFree.ts";
import { useNet } from "../hooks/useNet.ts";
import { type ScanResult, useScan } from "../hooks/useScan.ts";
import { useTitle } from "../hooks/useTitle.ts";
import { plural, shortAddress, xlm } from "../lib/format.ts";
import { squares, totals } from "../lib/tally.ts";
import { testSigner } from "../lib/wallet.ts";
import { Pill } from "../ui/Pill.tsx";
import s from "./Scan.module.css";

const explorer = (net: string, address: string) =>
  `https://stellar.expert/explorer/${net === "mainnet" ? "public" : "testnet"}/account/${address}`;

const money = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Glides a number to its new value: up from zero the first time, then quickly between choices. */
function useGlide(target: number) {
  const [v, setV] = useState(() => (reduceMotion() ? target : 0));
  const now = useRef(v);
  useEffect(() => {
    if (reduceMotion()) return;
    const o = { v: now.current };
    const tween = gsap.to(o, {
      v: target,
      duration: now.current === 0 ? 1.1 : 0.45,
      delay: now.current === 0 ? 0.3 : 0,
      ease: "power2.out",
      onUpdate: () => {
        now.current = o.v;
        setV(o.v);
      },
    });
    return () => {
      tween.kill();
    };
  }, [target]);
  return reduceMotion() ? target : v;
}

const WIDE = "(min-width: 1081px)";
const useWide = () =>
  useSyncExternalStore(
    (cb) => {
      const m = matchMedia(WIDE);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => matchMedia(WIDE).matches,
  );

export function Scan() {
  const { address = "" } = useParams();
  return (
    <div data-surface className={s.page}>
      <Nav wide center={<AddressForm key={address} initial={address} compact className={s.addr} />} />
      <Result key={address} address={address} />
    </div>
  );
}

function Result({ address }: { address: string }) {
  const net = useNet();
  const [attempt, setAttempt] = useState(0);
  const status = useScan(net, address, attempt);
  useTitle(shortAddress(address));

  if (status.phase === "ready")
    return <Ready key={status.result.at} address={address} result={status.result} onRescan={() => setAttempt((n) => n + 1)} />;

  if (status.phase === "error")
    return (
      <main className={s.layout} data-single>
        <section className={s.board}>
          <p className={s.who}>
            <code>{shortAddress(address)}</code>
          </p>
          <div className={s.failed}>
            <h2>{status.message}</h2>
            <div className={s.failedNext}>
              {status.retry && (
                <Pill tone="ghost" onClick={() => setAttempt((n) => n + 1)}>
                  Try again
                </Pill>
              )}
              <Link to={{ pathname: "/scan", search: net.name === "testnet" ? "net=testnet" : "" }}>Scan another account</Link>
            </div>
          </div>
        </section>
      </main>
    );

  return (
    <main className={s.layout} aria-busy="true">
      <section className={s.board}>
        <p className={s.who}>
          <code>{shortAddress(address)}</code>
          <span>Reading straight from the Stellar network</span>
        </p>
        <div className={s.lead}>
          <span className={s.k}>Molt can free</span>
          <span className={`${s.big} ${s.ghost}`} />
        </div>
        <div className={s.waiting} aria-hidden="true">
          {Array.from({ length: 120 }, (_, i) => (
            <i key={i} style={{ animationDelay: `${(i % 20) * 50 + Math.floor(i / 20) * 40}ms` }} />
          ))}
        </div>
      </section>
      <div className={`${s.rail} ${s.skeleton}`} aria-hidden="true">
        {Array.from({ length: 4 }, (_, i) => (
          <span key={i} style={{ animationDelay: `${i * 90}ms` }} />
        ))}
      </div>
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
  const [lit, setLit] = useState<Group | null>(null);
  const [sheet, setSheet] = useState(false);
  const wide = useWide();
  const t = useMemo(() => totals(state, plan, on), [state, plan, on]);
  const map = useMemo(() => squares(state, plan, on), [state, plan, on]);
  const signatures = useMemo(() => batches(t.chosen, address).length, [t.chosen, address]);
  const after = t.spendable + t.frees + t.gains;
  const figure = useGlide(Number(t.frees) / 1e7);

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
      <main className={s.layout} data-single>
        <Receipt net={net} before={state} after={status.after} hashes={status.hashes} test={!!testSigner(net, address)} onRescan={onRescan} />
      </main>
    );
  }
  const locked = status.phase === "working";
  const scanAnother = { pathname: "/scan", search: net.name === "testnet" ? "net=testnet" : "" };

  function open(g?: Group) {
    setSheet(true);
    if (g) requestAnimationFrame(() => document.getElementById(`group-${g}`)?.scrollIntoView({ block: "start" }));
  }

  const dock = !clean && (
    <Dock
      rail={wide}
      net={net}
      totals={t}
      signatures={signatures}
      pending={pending}
      status={status}
      onConnect={connect}
      onFree={free}
      onRescan={onRescan}
    />
  );

  return (
    <main className={s.layout}>
      <section className={s.board}>
        <header className={s.head}>
          <p className={s.who}>
            <code>{shortAddress(address)}</code>
            <span>{plural(state.trustlines.length, "token")}</span>
          </p>
          <p className={s.meta}>
            <button type="button" onClick={onRescan} disabled={locked}>
              Scan again
            </button>
            <a href={explorer(net.name, address)} target="_blank" rel="noreferrer">
              Explorer ↗
            </a>
          </p>
        </header>

        <div className={s.lead}>
          <div className={s.figure}>
            <span className={s.k}>{pending > 0 ? "Molt can free, so far" : "Molt can free"}</span>
            <span className={s.big} data-zero={t.frees === 0n || undefined}>
              {money(figure)}
              <small>XLM</small>
            </span>
            {t.gains > 0n && <span className={s.plus}>+{xlm(t.gains)} XLM from sales and claims</span>}
          </div>
          <p className={s.then}>
            <span>
              <b>{xlm(t.spendable)}</b> spendable now
            </span>
            <span data-after>
              <b>{xlm(after)}</b> after Molt
            </span>
          </p>
        </div>

        <div className={s.mapWrap}>
          <AccountMap squares={map} legend={false} lit={lit} pointed={null} disabled={locked} onToggle={(id, v) => change([id], v)} />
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

      <aside className={s.rail}>
        <div className={s.railIn}>
          {clean ? (
            <div className={s.clean}>
              <h2>Nothing to free here.</h2>
              <p>Every entry is in use or not Molt's to remove.</p>
              <p className={s.next}>
                <Link to={scanAnother}>Scan another account</Link>
                <Link to="/demo">Try a test account</Link>
              </p>
            </div>
          ) : (
            <>
              {result.capped && (
                <p className={s.capped} role="note">
                  Molt read the first 2,000 orders and payments. Free these, then scan again for the rest.
                </p>
              )}
              <h2 className={s.railHead}>What to free</h2>
              <Switches items={plan.items} on={on} disabled={locked} onChange={change} onPoint={setLit} onOpen={open} />
              <button type="button" className={s.all} onClick={() => open()}>
                See all {plural(plan.items.length + plan.held.length, "item")}
              </button>
            </>
          )}
          {wide && dock}
        </div>
      </aside>
      {!wide && dock}

      <Sheet open={sheet} title="Everything Molt found" onClose={() => setSheet(false)}>
        {plan.items.length > 0 && (
          <fieldset className={s.review} disabled={locked}>
            <Review net={net} items={plan.items} on={on} onChange={change} />
          </fieldset>
        )}
        {(plan.held.length > 0 || plan.spam > 0) && <LeftAlone held={plan.held} spam={plan.spam} flaggedAsOf={result.flaggedAsOf} />}
      </Sheet>
    </main>
  );
}
