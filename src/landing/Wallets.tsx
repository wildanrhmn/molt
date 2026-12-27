import type { CSSProperties } from "react";
import { useLayoutEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { gsap, reduceMotion } from "../effects/motion.ts";
import p from "./panel.module.css";
import s from "./Wallets.module.css";

// The chart's coordinates: x in % of the width, XLM mapped to % of the height.
const y = (xlm: number) => 90 - (xlm / 2.4) * 80;
const at = (x: number, xlm: number) => ({ "--x": `${x}%`, "--y": `${y(xlm)}%` }) as CSSProperties;

const WITH = `M0,${y(0)} H8 V${y(1.5)} H16 V${y(2)} H72 V${y(0)} H100`;
const AREA = `${WITH.replace(" H100", "")} Z`;
const WITHOUT = `M16,${y(1.5)} H100`;

/** The reclaim library, for wallets that pay to open their users' accounts. */
export function Wallets() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || reduceMotion()) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top 65%", once: true } });
      tl.from("[data-rise]", { y: 28, opacity: 0, duration: 0.9, stagger: 0.08, ease: "expo.out" }, 0)
        .from("[data-draw]", { clipPath: "inset(0 100% 0 0)", duration: 1.8, ease: "power2.inOut" }, 0.4)
        .from("[data-mark]", { y: 8, opacity: 0, duration: 0.5, stagger: 0.32, ease: "expo.out" }, 0.6)
        .from("[data-back]", { scale: 0.7, opacity: 0, duration: 0.7, ease: "back.out(2)" }, 1.9);
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={root} id="wallets" className={p.panel} aria-labelledby="wallets-title">
      <div className={p.inner}>
        <div className={s.head}>
          <h2 id="wallets-title" className={p.h2} data-rise>
            For wallets. <span className={p.dim}>Get back the XLM you lend.</span>
          </h2>
          <p className={p.lead} data-rise>
            Opening an account locks your XLM, and only the user's key can close it. An estimated 2.08M XLM is already
            stuck behind about a million empty accounts that wallets opened.
          </p>
        </div>

        <figure className={s.card} data-rise>
          <figcaption className={s.title}>
            <span>XLM you've locked for one user</span>
            <span className={s.legend}>
              <i data-k="with" /> With Molt <i data-k="without" /> Without
            </span>
          </figcaption>

          <div className={s.plot}>
            {[0, 1, 2].map((v) => (
              <span key={v} className={s.grid} style={at(0, v)}>
                {v}
              </span>
            ))}

            <div className={s.lines} data-draw>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <path d={AREA} className={s.area} />
                <path d={WITHOUT} className={s.without} />
                <path d={WITH} className={s.with} />
              </svg>
              {[
                [8, 1.5],
                [16, 2],
                [40, 2],
              ].map(([x, v]) => (
                <i key={x} className={s.dot} style={at(x, v)} />
              ))}
            </div>

            <span className={s.mark} style={at(8, 1.5)} data-mark data-side="below">
              <b>−1.5</b> Opens the account
            </span>
            <span className={s.mark} style={at(16, 2)} data-mark>
              <b>−0.5</b> User approves a reclaim
            </span>
            <span className={s.mark} style={at(40, 2)} data-mark data-minor>
              <b>±0</b> Uses the wallet, approval renewed
            </span>
            <span className={s.stuck} style={at(100, 1.5)} data-mark data-minor>
              Locked for good
            </span>
            <span className={s.back} style={at(72, 0.9)} data-back>
              +2.0 XLM
              <small>back to you</small>
            </span>
          </div>

          <div className={s.axis} aria-hidden="true">
            <span style={at(8, 0)}>Sign-up</span>
            <span className={s.span} style={{ "--a": "40%", "--b": "72%" } as CSSProperties}>
              A quiet year
            </span>
          </div>
        </figure>

        <ul className={s.proof} data-rise>
          <li>
            <b>Empty accounts only.</b> Any token balance blocks it.
          </li>
          <li>
            <b>One signature.</b> Given at sign-up, renewed in the user's own transactions.
          </li>
          <li>
            <b>Proven on testnet.</b> Reclaimed, refused when used, refused when holding.{" "}
            <Link to="/wallets" className={s.watch}>
              Watch it run →
            </Link>
          </li>
        </ul>
      </div>
    </section>
  );
}
