import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Nav } from "../components/Nav.tsx";
import { buildDemo } from "../engine/demo.ts";
import { useTitle } from "../hooks/useTitle.ts";
import { go } from "../lib/go.ts";
import { rememberTestKey } from "../lib/wallet.ts";
import { Pill } from "../ui/Pill.tsx";
import s from "./Demo.module.css";

// The order buildDemo reports its steps in. Each square and list line lands with one of them.
const STEPS = ["Creating test accounts", "Filling it with tokens", "Leaving orders, a note and an unclaimed payment"];

const CLUTTER = [
  { text: "An airdropped token nobody buys", step: 1 },
  { text: "A token whose issuer closed their account", step: 2 },
  { text: "Empty holdings", step: 1 },
  { text: "A token that still has buyers", step: 1 },
  { text: "Open orders and a stored note", step: 2 },
  { text: "A payment waiting to be claimed", step: 1 },
  { text: "A payment it sent that nobody claimed", step: 2 },
];

// What the build leaves holding reserve: 2 base, 6 tokens, 2 orders, a note, and 3 for the two
// payments it sent (each claimant on a payment holds 0.5 XLM, and one of them has two).
const SQUARES = [0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2];

export function Demo() {
  useTitle("Try it on a test account");
  const navigate = useNavigate();
  // -1 before the build, then the step running; STEPS.length once it's done.
  const [at, setAt] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  const busy = at >= 0;

  async function start() {
    setError(null);
    setAt(0);
    try {
      const { user } = await buildDemo((text) => setAt(Math.max(0, STEPS.indexOf(text))));
      setAt(STEPS.length);
      rememberTestKey(user.secret());
      go(navigate, { pathname: `/scan/${user.publicKey()}`, search: "net=testnet" });
    } catch (e) {
      console.error(e);
      setAt(-1);
      setError("The testnet didn't respond in time. Try again in a moment.");
    }
  }

  const state = (step: number) => (at > step ? "done" : at === step ? "now" : "todo");

  return (
    <div data-surface className={s.page}>
      <Nav wide testnet />
      <main className={s.layout}>
        <section className={s.board}>
          <p className={s.who}>Stellar testnet · test XLM only</p>
          <div className={s.lead}>
            <h1>Clutter a test account, then free it.</h1>
            <div className={s.squares} role="img" aria-label={`${SQUARES.length} squares of 0.5 XLM the test account will hold back`}>
              {SQUARES.map((step, i) => (
                <i key={i} data-base={i < 2 || undefined} data-state={state(step)} style={{ "--i": i } as React.CSSProperties} />
              ))}
            </div>
            <p className={s.caption} aria-live="polite">
              {at < 0 ? "Each square will hold 0.5 XLM back." : at < STEPS.length ? `${STEPS[at]}…` : "Built. Opening it…"}
            </p>
          </div>
        </section>

        <aside className={s.rail}>
          <h2>What goes in it</h2>
          <ul className={s.list}>
            {CLUTTER.map((c) => (
              <li key={c.text} data-state={state(c.step)}>
                <i aria-hidden="true" />
                {c.text}
              </li>
            ))}
          </ul>
          <div className={s.go}>
            {error && (
              <p className={s.error} role="alert">
                {error}
              </p>
            )}
            <Pill busy={busy} onClick={start} className={s.button}>
              {busy ? "Building" : "Build a test account"}
            </Pill>
            <span>Takes under a minute. The key stays in this tab.</span>
          </div>
        </aside>
      </main>
    </div>
  );
}
