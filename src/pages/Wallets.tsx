import { useEffect, useReducer, useState } from "react";
import { Nav } from "../components/Nav.tsx";
import { NETWORKS } from "../engine/network.ts";
import { txLink } from "../hooks/useFree.ts";
import { money, useGlide } from "../hooks/useGlide.ts";
import { useTitle } from "../hooks/useTitle.ts";
import { xlm } from "../lib/format.ts";
import { type Event, QUIET, runReclaim, USERS, type Who } from "../reclaim/live.ts";
import { Pill } from "../ui/Pill.tsx";
import s from "./Wallets.module.css";

const net = NETWORKS.testnet;
const SOURCE = "https://github.com/wildanrhmn/molt/blob/main/src/reclaim/reclaim.ts";

const STEPS = [
  "A wallet gets test XLM",
  "It signs up three users and pays their reserves",
  "Each user approves one reclaim",
  "One keeps using the wallet, one receives a token",
  `A quiet year, shortened to ${QUIET} seconds`,
  "The wallet reclaims what it can",
];

const NAMES: Record<Who, string> = { quiet: "Goes quiet", active: "Keeps using it", holder: "Holds a token" };

type UserState = { state: "none" | "open" | "armed" | "used" | "reclaimed" | "refused"; note?: string; hash?: string };

interface Run {
  step: number;
  done: boolean;
  locked: bigint;
  /** The most the wallet had locked during the run. */
  peak: bigint;
  txs: string[][];
  users: Record<Who, UserState>;
  until: number;
}

const fresh = (): Run => ({
  step: -1,
  done: false,
  locked: 0n,
  peak: 0n,
  txs: STEPS.map(() => []),
  users: { quiet: { state: "none" }, active: { state: "none" }, holder: { state: "none" } },
  until: 0,
});

function reduce(r: Run, e: Event | { kind: "reset" } | { kind: "done" }): Run {
  switch (e.kind) {
    case "reset":
      return fresh();
    case "done":
      return { ...r, done: true, step: STEPS.length };
    case "step":
      return { ...r, step: e.step };
    case "tx":
      return { ...r, txs: r.txs.map((list, i) => (i === e.step ? [...list, e.hash] : list)) };
    case "locked":
      return { ...r, locked: e.stroops, peak: e.stroops > r.peak ? e.stroops : r.peak };
    case "wait":
      return { ...r, until: e.until };
    case "user":
      return { ...r, users: { ...r.users, [e.who]: { state: e.state, note: e.note ?? r.users[e.who].note, hash: e.hash } } };
  }
}

/** Seconds left until a time, ticking. */
function useCountdown(until: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [until]);
  return until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0;
}

// Which of a user's four squares exist: two for the account, one for its token line, one for the approval.
const squares = (u: UserState) => {
  const open = u.state !== "none";
  const armed = open && u.state !== "open";
  return [open, open, open, armed];
};

export function Wallets() {
  useTitle("Reclaim for wallets");
  const [run, dispatch] = useReducer(reduce, undefined, fresh);
  const [error, setError] = useState<string | null>(null);
  const busy = run.step >= 0 && !run.done;
  const left = useCountdown(run.step === 4 ? run.until : 0);
  const figure = useGlide(Number(run.locked) / 1e7);

  async function start() {
    setError(null);
    dispatch({ kind: "reset" });
    try {
      await runReclaim(dispatch);
      dispatch({ kind: "done" });
    } catch (e) {
      console.error(e);
      dispatch({ kind: "reset" });
      setError("The testnet didn't respond in time. Try again in a moment.");
    }
  }

  const state = (i: number) => (run.done || run.step > i ? "done" : run.step === i ? "now" : "todo");

  return (
    <div data-surface className={s.page}>
      <Nav wide testnet />
      <main className={s.layout}>
        <section className={s.board}>
          <p className={s.who}>For wallets that pay to open their users' accounts</p>

          <div className={s.lead}>
            <span className={s.k}>XLM the wallet has locked for its users</span>
            <span className={s.big} data-zero={run.locked === 0n || undefined}>
              {money(figure)}
              <small>XLM</small>
            </span>
            {run.done && run.peak > run.locked && <span className={s.plus}>{xlm(run.peak - run.locked)} XLM came back to the wallet</span>}
          </div>

          <ul className={s.users}>
            {USERS.map((who) => {
              const u = run.users[who];
              return (
                <li key={who} data-state={u.state}>
                  <b>{NAMES[who]}</b>
                  <div className={s.squares} aria-hidden="true">
                    {squares(u).map((on, i) => (
                      <i key={i} data-on={on || undefined} data-approval={i === 3 || undefined} />
                    ))}
                  </div>
                  <p>
                    {u.note ?? (u.state === "none" ? "Not signed up yet" : u.state === "open" ? "Signed up" : "Approved a reclaim")}
                    {u.hash && (
                      <>
                        {" "}
                        <a href={txLink(net, u.hash)} target="_blank" rel="noreferrer">
                          Transaction ↗
                        </a>
                      </>
                    )}
                  </p>
                </li>
              );
            })}
          </ul>
          <p className={s.caption}>Each square is 0.5 XLM the wallet locked. The dark one is the user's approval.</p>
        </section>

        <aside className={s.rail}>
          <h2>Watch it on testnet</h2>
          <ol className={s.steps}>
            {STEPS.map((text, i) => (
              <li key={text} data-state={state(i)}>
                <i aria-hidden="true" />
                <span>
                  {text}
                  {i === 4 && run.step === 4 && <em> · {left}s</em>}
                </span>
                {run.txs[i].map((h) => (
                  <a key={h} href={txLink(net, h)} target="_blank" rel="noreferrer" aria-label={`Transaction ${h.slice(0, 6)}`}>
                    ↗
                  </a>
                ))}
              </li>
            ))}
          </ol>
          <div className={s.go}>
            {error && (
              <p className={s.error} role="alert">
                {error}
              </p>
            )}
            <Pill busy={busy} onClick={start} className={s.button}>
              {busy ? "Running" : run.done ? "Run it again" : "Run it on testnet"}
            </Pill>
            <p>
              About a minute. Test XLM only.{" "}
              <a href={SOURCE} target="_blank" rel="noreferrer">
                The library ↗
              </a>
            </p>
          </div>
        </aside>
      </main>
    </div>
  );
}
