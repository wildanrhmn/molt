import { useLayoutEffect, useRef } from "react";
import { gsap, reduceMotion } from "../effects/motion.ts";
import p from "./panel.module.css";
import s from "./Numbers.module.css";

// From a read-only scan of mainnet on 25 Dec 2026.
const FIGURES = [
  { value: 8.9, dp: 1, unit: "M XLM", label: "locked under tokens from flagged scam issuers", est: true },
  { value: 75, dp: 0, unit: "%", label: "of the 3.2 million sends waiting to be claimed are scams" },
  { value: 72, dp: 0, unit: "%", label: "of everyday accounts have at least 1\u00a0XLM to free" },
];

/** How much dead weight the network carries, in three figures. */
export function Numbers() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || reduceMotion()) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top 70%", once: true } });
      tl.from("[data-rise]", { y: 28, opacity: 0, duration: 0.9, stagger: 0.08, ease: "expo.out" }, 0);
      el.querySelectorAll<HTMLElement>("[data-count]").forEach((n, i) => {
        const end = Number(n.dataset.count);
        const dp = Number(n.dataset.dp);
        const o = { v: 0 };
        tl.to(o, { v: end, duration: 1.2, ease: "power3.out", onUpdate: () => (n.textContent = o.v.toFixed(dp)) }, 0.2 + i * 0.08);
      });
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={root} id="numbers" className={`${p.panel} ${s.night}`} aria-labelledby="numbers-title">
      <div className={p.inner}>
        <div className={s.head}>
          <h2 id="numbers-title" className={p.h2} data-rise>
            Stellar carries dead weight. <span className={p.dim}>We measured it.</span>
          </h2>
          <p className={p.lead} data-rise>
            We read the whole network on 25 December, without signing anything.
          </p>
        </div>

        <dl className={s.figures}>
          {FIGURES.map((f) => (
            <div key={f.label} className={s.figure} data-rise>
              <dd className={s.value}>
                <span data-count={f.value} data-dp={f.dp}>
                  {f.value.toFixed(f.dp)}
                </span>
                <small>{f.unit}</small>
              </dd>
              <dt className={s.label}>
                {f.label}
                {f.est && <em> (est.)</em>}
              </dt>
            </div>
          ))}
        </dl>

        <p className={s.foot} data-rise>
          Est. is scaled up from a random sample. Everyday accounts are 600 random holders of AQUA, a long-standing token.
        </p>
      </div>
    </section>
  );
}
