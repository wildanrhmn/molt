import { useLayoutEffect, useRef } from "react";
import { gsap, reduceMotion } from "../effects/motion.ts";
import s from "./Numbers.module.css";

// From a read-only scan of mainnet on 25 Dec 2026. Everyday accounts: 600 random AQUA holders.
const FIGURES = [
  { value: 46, label: "of everyday accounts hold a scam token" },
  { value: 75, label: "of sends waiting to be claimed are scams" },
  { value: 72, label: "of everyday accounts have XLM to free" },
];

// Lit dots shade from pale to cobalt, row by row.
const shade = (row: number) => `color-mix(in oklab, #4f6dff ${30 + row * 7.5}%, #e4e9ff)`;

/** The network's dead weight: one figure as the heading, three as dot grids. */
export function Numbers() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || reduceMotion()) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top 70%", once: true } });
      tl.from("[data-rise]", { y: 32, opacity: 0, duration: 1, stagger: 0.08, ease: "expo.out" }, 0)
        .fromTo("[data-sheen]", { backgroundPosition: "130% 0" }, { backgroundPosition: "-30% 0", duration: 1.8, ease: "power2.inOut" }, 0.3)
        .from("[data-lit]", { opacity: 0, scale: 0.3, duration: 0.5, stagger: { each: 0.008 }, ease: "back.out(2)" }, 0.5);
      el.querySelectorAll<HTMLElement>("[data-count]").forEach((n, i) => {
        const end = Number(n.dataset.count);
        const dp = Number(n.dataset.dp ?? 0);
        const o = { v: 0 };
        tl.to(o, { v: end, duration: 1.4, ease: "power3.out", onUpdate: () => (n.textContent = o.v.toFixed(dp)) }, 0.3 + i * 0.1);
      });
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={root} id="numbers" className={s.night} aria-labelledby="numbers-title">
      <div className={s.inner}>
        <h2 id="numbers-title" className={s.title}>
          <span className={s.big} data-rise>
            <span className={s.glint} data-sheen>
              <span data-count="8.9" data-dp="1">
                8.9
              </span>
              M XLM
            </span>
          </span>
          <span className={s.rest} data-rise>
            sits under scam tokens on Stellar.
          </span>
        </h2>

        <div className={s.grid}>
          {FIGURES.map((f) => (
            <figure key={f.label} className={s.fig} data-rise>
              <div className={s.dots} aria-hidden="true">
                {Array.from({ length: 100 }, (_, i) =>
                  i < f.value ? <i key={i} data-lit style={{ background: shade(Math.floor(i / 10)) }} /> : <i key={i} />,
                )}
              </div>
              <figcaption>
                <span className={s.pct}>
                  <span className={s.glint}>
                    <span data-count={f.value}>{f.value}</span>%
                  </span>
                </span>
                <span className={s.label}>{f.label}</span>
              </figcaption>
            </figure>
          ))}
        </div>

        <p className={s.foot} data-rise>
          Read from mainnet on 25 Dec 2026. 8.9M is estimated from a random sample of flagged issuers; everyday accounts
          are 600 random AQUA holders.
        </p>
      </div>
    </section>
  );
}
