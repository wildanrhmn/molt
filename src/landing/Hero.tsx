import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AddressForm } from "../components/AddressForm.tsx";
import { ReserveGrid } from "../components/ReserveGrid.tsx";
import { gsap, reduceMotion, SplitText } from "../effects/motion.ts";
import type { Cell } from "../lib/tally.ts";
import s from "./Hero.module.css";

// Scanned on mainnet on 25 Dec 2026: 68.52 XLM held, 0.52 spendable, 131 entries Molt can drop.
export const SAMPLE = "GDZZHU2UGUP3WZTJKDC2VW6ZZWKHURMMP4JUZFLOSJRUOXQAJ6D6V2C6";
const AFTER: Cell[] = [...Array(2).fill("base"), ...Array(131).fill("free"), ...Array(3).fill("keep")];
const BEFORE: Cell[] = AFTER.map((c) => (c === "free" ? "keep" : c));

export function Hero() {
  const root = useRef<HTMLElement>(null);
  const [shed, setShed] = useState(false);

  // Words tip up into place, the copy follows, and the account card is dealt in from below.
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || reduceMotion()) return;
    const ctx = gsap.context(() => {
      const split = SplitText.create(el.querySelectorAll("h1 [data-line]"), { type: "words" });
      gsap
        .timeline({ defaults: { ease: "expo.out" } })
        .from(split.words, { yPercent: 50, rotateX: -45, opacity: 0, transformOrigin: "50% 100%", duration: 0.9, stagger: 0.05 }, 0.1)
        .from("[data-hero=copy]", { y: 14, opacity: 0, duration: 0.6, stagger: 0.08, ease: "power3.out" }, 0.35)
        .from("[data-hero=card]", { y: 140, opacity: 0, duration: 1.3 }, 0.4);
    }, el);
    return () => ctx.revert();
  }, []);

  // Once the card has landed, its dead weight turns over to "comes back", square by square.
  useEffect(() => {
    const t = setTimeout(() => setShed(true), reduceMotion() ? 0 : 1300);
    return () => clearTimeout(t);
  }, []);

  return (
    <section ref={root} className={s.hero} aria-labelledby="hero-title">
      <div className={s.grid}>
        <div className={s.copy}>
          <h1 id="hero-title" className={s.title}>
            <span data-line>Get back the XLM</span> <span data-line className={s.dim}>your account can't spend.</span>
          </h1>
          <p className={s.lead} data-hero="copy">
            Every token on a Stellar account locks 0.5 XLM, the scam ones you never asked for included. Molt finds the
            dead weight and frees that XLM in as few signatures as it takes.
          </p>
          <div className={s.actions} data-hero="copy">
            <AddressForm className={s.form} />
            <a className={s.quiet} href="#how">
              See how it works
            </a>
          </div>
        </div>
        <figure className={s.card} data-hero="card" data-shed={shed || undefined}>
          <figcaption className={s.cardHead}>
            <span>A real account, scanned 25 Dec</span>
            <Link to={`/scan/${SAMPLE}`}>Scan it live</Link>
          </figcaption>
          <dl className={s.nums}>
            <div>
              <dt>Holds</dt>
              <dd>68.52</dd>
            </div>
            <div>
              <dt>Can spend</dt>
              <dd>0.52</dd>
            </div>
            <div className={s.after}>
              <dt>After Molt</dt>
              <dd>66.02</dd>
            </div>
          </dl>
          <div className={s.gridWrap}>
            <ReserveGrid cells={shed ? AFTER : BEFORE} sweep />
          </div>
          <p className={s.cardFoot}>
            131 dead tokens, each holding 0.5 XLM. Molt frees <b>65.50 XLM</b>.
          </p>
        </figure>
      </div>
    </section>
  );
}
