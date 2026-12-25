import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AddressForm } from "../components/AddressForm.tsx";
import { ReserveGrid } from "../components/ReserveGrid.tsx";
import type { Cell } from "../lib/tally.ts";
import s from "./Hero.module.css";

// Scanned on mainnet on 25 Dec 2026: 68.52 XLM held, 0.52 spendable, 131 entries Molt can drop.
export const SAMPLE = "GDZZHU2UGUP3WZTJKDC2VW6ZZWKHURMMP4JUZFLOSJRUOXQAJ6D6V2C6";
const AFTER: Cell[] = [...Array(2).fill("base"), ...Array(131).fill("free"), ...Array(3).fill("keep")];
const BEFORE: Cell[] = AFTER.map((c) => (c === "free" ? "keep" : c));

export function Hero() {
  const [shed, setShed] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShed(true), 900);
    return () => clearTimeout(t);
  }, []);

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
      <figure className={s.sample} data-shed={shed || undefined}>
        <figcaption>A real account, scanned 25 Dec</figcaption>
        <dl className={s.sampleNums}>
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
        <ReserveGrid cells={shed ? AFTER : BEFORE} sweep />
        <p className={s.sampleFoot}>
          <span>
            131 dead tokens, each holding 0.5 XLM. Molt frees <b>65.50 XLM</b>.
          </span>
          <Link to={`/scan/${SAMPLE}`}>Scan it live</Link>
        </p>
      </figure>
    </main>
  );
}
