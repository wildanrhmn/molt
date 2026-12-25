import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { buildDemo } from "../engine/demo.ts";
import { useTitle } from "../hooks/useTitle.ts";
import { rememberTestKey } from "../lib/wallet.ts";
import { Pill } from "../ui/Pill.tsx";
import { Wordmark } from "../ui/Wordmark.tsx";
import scan from "./Scan.module.css";
import s from "./Demo.module.css";

const CLUTTER = [
  "An airdropped token nobody buys",
  "A token whose issuer closed their account",
  "Empty holdings",
  "A token that still has buyers",
  "Open orders and a stored note",
  "A payment waiting to be claimed",
  "A payment it sent that nobody claimed",
];

export function Demo() {
  useTitle("Try it on a test account");
  const navigate = useNavigate();
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setError(null);
    try {
      const { user } = await buildDemo(setStep);
      rememberTestKey(user.secret());
      navigate({ pathname: `/scan/${user.publicKey()}`, search: "net=testnet" });
    } catch (e) {
      console.error(e);
      setStep(null);
      setError("The testnet didn't respond in time. Try again in a moment.");
    }
  }

  return (
    <div data-surface>
      <header className={scan.nav} data-narrow>
        <a href="/" aria-label="Molt home">
          <Wordmark />
        </a>
        <span className={scan.netTag}>Testnet</span>
      </header>
      <main className={s.panel}>
        <h1>Try Molt on a cluttered test account.</h1>
        <p className={s.lead}>
          No junk of your own? Molt builds a fresh account on the Stellar testnet with the clutter real accounts
          collect, then you free it. Test XLM only, and the key stays in this tab.
        </p>
        <ul className={s.list}>
          {CLUTTER.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <div className={s.go}>
          <Pill busy={!!step} onClick={start}>
            {step ? step : "Build a test account"}
          </Pill>
          <span>Takes under a minute.</span>
        </div>
        {error && <p className={scan.error} role="alert">{error}</p>}
      </main>
    </div>
  );
}
