import { useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AddressForm } from "../components/AddressForm.tsx";
import { Nav } from "../components/Nav.tsx";
import { gsap, reduceMotion, SplitText } from "../effects/motion.ts";
import { useNet } from "../hooks/useNet.ts";
import { useNetLink } from "../hooks/useNetLink.ts";
import { useTitle } from "../hooks/useTitle.ts";
import { SAMPLE } from "../landing/Hero.tsx";
import { go } from "../lib/go.ts";
import { connectWallet } from "../lib/wallet.ts";
import { PillLink } from "../ui/Pill.tsx";
import s from "./Home.module.css";
import { XRay } from "./XRay.tsx";

const declined = (e: unknown) => /reject|declin|denied|cancel|closed/i.test(String((e as Error)?.message ?? e));

/** Where the app starts: connect a wallet, or paste any address. */
export function Home() {
  useTitle("Scan an account");
  const net = useNet();
  const netLink = useNetLink();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || reduceMotion()) return;
    const ctx = gsap.context(() => {
      const split = SplitText.create(el.querySelector("h1"), { type: "words" });
      gsap
        .timeline({ defaults: { ease: "expo.out" } })
        .from(split.words, { yPercent: 50, rotateX: -45, opacity: 0, transformOrigin: "50% 100%", duration: 0.9, stagger: 0.05 }, 0.05)
        .from("[data-in]", { y: 16, opacity: 0, duration: 0.7, stagger: 0.07, ease: "power3.out" }, 0.3);
    }, el);
    return () => ctx.revert();
  }, []);

  async function connect() {
    setBusy(true);
    setError(null);
    try {
      const signer = await connectWallet(net);
      go(navigate, { pathname: `/scan/${signer.address}`, search: params.toString() });
    } catch (e) {
      // Closing the wallet picker lands here too, and needs no message.
      if (!declined(e) && e instanceof Error && e.message) setError(e.message);
      setBusy(false);
    }
  }

  const testnet = net.name === "testnet";

  return (
    <div data-surface className={s.page}>
      <Nav
        wide
        end={
          <nav className={s.links} aria-label="About Molt">
            <Link to="/#how">How it works</Link>
            <Link to="/#answers">Answers</Link>
          </nav>
        }
      />
      <main ref={root} className={s.home}>
        <section className={s.pick}>
          <h1 className={s.title}>Which account should Molt read?</h1>
          <p className={s.lead} data-in>
            It reads first and shows you what can come back. Nothing changes until you sign.
          </p>

          <div className={s.ways} data-in>
            <button type="button" className={s.wallet} onClick={connect} disabled={busy} aria-busy={busy || undefined}>
              <span className={s.walletText}>
                <b>{busy ? "Waiting for your wallet" : "Connect your wallet"}</b>
                <span>Molt scans the account you connect</span>
              </span>
              <span className={s.arrow} aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M4 9h10M10 5l4 4-4 4" />
                </svg>
              </span>
            </button>
            {error && (
              <p className={s.error} role="alert">
                {error}
              </p>
            )}
            <p className={s.or}>or look at any address</p>
            <AddressForm large className={s.addr} />
          </div>

          <dl className={s.facts} data-in>
            <div>
              <dt>Read-only</dt>
              <dd>Looking needs no wallet</dd>
            </div>
            <div>
              <dt>Worth something?</dt>
              <dd>Kept, unless you sell</dd>
            </div>
            <div>
              <dt>Molt takes</dt>
              <dd>Nothing at all</dd>
            </div>
          </dl>

          <p className={s.net} data-in>
            <span>
              Reading <b>Stellar {testnet ? "testnet" : "mainnet"}</b>
            </span>
            <Link to={netLink(testnet ? "mainnet" : "testnet")}>Switch to {testnet ? "mainnet" : "testnet"}</Link>
          </p>
        </section>

        <aside className={s.side} aria-label={testnet ? "Try a test account" : "A real account, read by Molt"}>
          {testnet ? (
            <div className={s.test}>
              <p className={s.sideKey}>Nothing to clear on testnet?</p>
              <h2>Get a test account full of junk, and free it yourself.</h2>
              <ul>
                <li>
                  <i aria-hidden="true" />A scam airdrop nobody buys
                </li>
                <li>
                  <i aria-hidden="true" />A token whose issuer closed their account
                </li>
                <li>
                  <i aria-hidden="true" />Empty holdings
                </li>
                <li>
                  <i aria-hidden="true" />A payment it sent that nobody claimed
                </li>
                <li data-stays>
                  <i aria-hidden="true" />A token that still has buyers, left to you
                </li>
              </ul>
              <div className={s.testGo}>
                <PillLink to="/demo">Build a test account</PillLink>
                <span>Under a minute. Test XLM only.</span>
              </div>
            </div>
          ) : (
            <XRay to={`/scan/${SAMPLE}`} />
          )}
        </aside>
      </main>
    </div>
  );
}
