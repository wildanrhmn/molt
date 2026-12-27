import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AddressForm } from "../components/AddressForm.tsx";
import { gsap, reduceMotion, SplitText } from "../effects/motion.ts";
import s from "./Hero.module.css";

// Scanned on mainnet on 25 Dec 2026: 68.52 XLM held, 0.52 spendable, 131 tokens Molt can drop.
export const SAMPLE = "GDZZHU2UGUP3WZTJKDC2VW6ZZWKHURMMP4JUZFLOSJRUOXQAJ6D6V2C6";

// The account's real trustlines, as Horizon lists them. Each one holds a 0.5 XLM reserve.
const JUNK = (
  "ADA aXelar BCH BLK BRICS BRICSGOLD BRONZE BTC BTC BTCBRKB BTCCARD BTCNVIDIA BTCQ BTCTESLA CHATGPT CHEVRON " +
  "Cloud CRE DOGE eBCH eBNB eBTC eDOGE eETH ELECTRUM eLTC eSHIB eSHIB ETH ETHP eXLM eXRP eXRP GOLD GOLDRESERVE " +
  "INDUSX JPMORGAN LCX LEAD LINE LINEG LINEG LTC NICKEL OVRL PALLADIUM PALLADIUM PENDULUM PI PLATINUM QADA QADA " +
  "QALGO QBTC QBUSD QETH QFS QHBAR QNT QUSDC QXDC QXLM QXRP SCOP SILVER SOL SOROBTC SOROXLM SOROXRP SPN SSK " +
  "STARWOOD STEEL SWISSCUSTODY TAO TAO TESLAMEDBED TIAMONDS TRADELENS TRONIX TURBO TWITTER TWITTER USDE USDE " +
  "USDX USDX USDX VENTAS VLW wBTC WHIPLASH wXRP X X X XBCH XBCH XBNB XBNB XBTC XBTC XDOGE XDOGE xELON xELON " +
  "XETH XETH XLM xlmGOLD xlmPALL XLTC XLTC XLX XMR XRP XRP XRP XRPaypal XRPBTC XRPCard XRPGOLD XRPIBM XRPQ " +
  "XRPSILVER XRPVISA XSHIB Y YFI yMICROSOFT ZINC"
).split(" ");
const KEPT = ["AQUA", "neco", "SHX"];

type Bar = { kind: "base" | "junk" | "kept"; name: string };
const BARS: Bar[] = [
  { kind: "base", name: "Base reserve" },
  { kind: "base", name: "Base reserve" },
  ...JUNK.map((name) => ({ kind: "junk" as const, name })),
  ...KEPT.map((name) => ({ kind: "kept" as const, name })),
];
const CALLOUTS = ["BRICSGOLD", "CHATGPT", "JPMORGAN", "TESLAMEDBED", "xELON", "yMICROSOFT"].map((n) =>
  BARS.findIndex((b) => b.name === n),
);
const STEP = 0.016;
const at = (i: number) => `${((i + 0.5) / BARS.length) * 100}%`;

export function Hero() {
  const root = useRef<HTMLElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const bars = [...el.querySelectorAll<HTMLElement>("[data-bar]")];
    const junk = bars.filter((b) => b.dataset.bar === "junk");
    const labels = [...el.querySelectorAll<HTMLElement>("[data-callout]")];
    const freed = el.querySelector<HTMLElement>("[data-freed]")!;
    const free = (b: HTMLElement) => {
      b.dataset.on = "";
      const i = String(bars.indexOf(b));
      labels.forEach((l) => l.dataset.callout === i && (l.dataset.on = ""));
    };
    if (reduceMotion()) {
      junk.forEach(free);
      return;
    }

    const ctx = gsap.context(() => {
      const split = SplitText.create(el.querySelectorAll("h1 [data-line]"), { type: "words" });
      const count = { v: 0 };
      const tl = gsap
        .timeline({ defaults: { ease: "expo.out" } })
        .from(split.words, { yPercent: 50, rotateX: -45, opacity: 0, transformOrigin: "50% 100%", duration: 0.9, stagger: 0.05 }, 0.1)
        .from("[data-hero=copy]", { y: 14, opacity: 0, duration: 0.6, stagger: 0.08, ease: "power3.out" }, 0.35)
        .from("[data-hero=account]", { opacity: 0, duration: 0.6 }, 0.5)
        .from(bars, { scaleY: 0, duration: 0.8, stagger: 0.004 }, 0.55)
        // The wave: each dead token lets go of its 0.5 XLM, left to right, and the total climbs with it.
        .to(junk, {
          keyframes: { scaleY: [1, 1.3, 1] },
          duration: 0.45,
          ease: "power2.out",
          stagger: STEP,
        }, 1.5)
        .fromTo(count, { v: 0 }, {
          v: 65.5,
          duration: (JUNK.length - 1) * STEP + 0.1,
          ease: "none",
          onUpdate: () => void (freed.textContent = count.v.toFixed(2)),
        }, 1.5);
      junk.forEach((b, i) => tl.call(free, [b], 1.5 + i * STEP));
    }, el);
    return () => {
      ctx.revert();
      [...bars, ...labels].forEach((n) => delete n.dataset.on);
      freed.textContent = "65.50";
    };
  }, []);

  const pick = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setHover(Math.min(BARS.length - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * BARS.length))));
  };
  const tip = hover === null ? null : BARS[hover];

  return (
    <section ref={root} className={s.hero} aria-labelledby="hero-title">
      <div className={s.inner}>
        <div className={s.copy}>
          <h1 id="hero-title" className={s.title}>
            <span data-line>Get back the XLM</span> <span data-line className={s.dim}>your account can't spend.</span>
          </h1>
          <p className={s.lead} data-hero="copy">
            Every token locks 0.5 XLM, the scam ones too. Molt finds the dead weight and frees it.
          </p>
          <div className={s.actions} data-hero="copy">
            <AddressForm className={s.form} />
            <a className={s.quiet} href="#how">
              See how it works
            </a>
          </div>
        </div>

        <figure className={s.account} data-hero="account">
          <figcaption className={s.head}>
            <span>
              A real account on mainnet <code>GDZZ…V2C6</code> · 134 tokens
            </span>
            <Link to={`/scan/${SAMPLE}`}>Scan it live →</Link>
          </figcaption>

          <div className={s.callouts} aria-hidden>
            {CALLOUTS.map((i) => (
              <span key={i} data-callout={i} style={{ left: at(i) }}>
                {BARS[i].name}
              </span>
            ))}
          </div>
          <div
            className={s.bars}
            role="img"
            aria-label="134 tokens, each holding 0.5 XLM. 131 are scams or worth nothing."
            onPointerMove={pick}
            onPointerLeave={() => setHover(null)}>
            {BARS.map((b, i) => (
              <i key={i} data-bar={b.kind} data-hover={hover === i || undefined} />
            ))}
            {tip && (
              <span className={s.tip} style={{ left: at(hover!) }} aria-hidden>
                <b>{tip.name}</b>
                {tip.kind === "junk" ? "Scam or dead · frees 0.5 XLM" : tip.kind === "kept" ? "Kept" : "Every account keeps 1 XLM"}
              </span>
            )}
          </div>

          <dl className={s.legend}>
            <div>
              <dt>Can spend</dt>
              <dd>0.52</dd>
            </div>
            <div className={s.freed}>
              <dt>Molt frees, from 131 scams and dead tokens</dt>
              <dd>
                <span data-freed>65.50</span> XLM
              </dd>
            </div>
            <div className={s.kept}>
              <dt>Reserve and kept</dt>
              <dd>2.50</dd>
            </div>
          </dl>
        </figure>
      </div>
    </section>
  );
}
