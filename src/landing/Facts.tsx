import { useLayoutEffect, useRef } from "react";
import { gsap, reduceMotion } from "../effects/motion.ts";
import p from "./panel.module.css";
import s from "./Facts.module.css";

const FACTS = [
  { term: "Locked per entry", value: "0.5 XLM", note: "Every token, open order and note on an account holds it." },
  { term: "Changes per signature", value: "Up to 100", note: "Even an account with 995 tokens took only 19 signatures." },
  { term: "Before you sign", value: "Read-only", note: "Scanning any address needs no wallet and changes nothing." },
  { term: "Tokens with buyers", value: "Never destroyed", note: "They're offered for sale instead, and left off unless you choose." },
  { term: "Funds held by Molt", value: "None", note: "Every change is a transaction your own wallet signs." },
  { term: "Cost", value: "The network fee", note: "From 0.00001 XLM per change. Molt takes no cut." },
];

/** What Molt does to an account, and what it won't, stated once. */
export function Facts() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || reduceMotion()) return;
    const ctx = gsap.context(() => {
      gsap.from("[data-fact]", {
        y: 24,
        opacity: 0,
        duration: 0.8,
        stagger: 0.06,
        ease: "expo.out",
        scrollTrigger: { trigger: el, start: "top 80%", once: true },
      });
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={root} className={p.panel} aria-labelledby="facts-title">
      <div className={`${p.inner} ${s.grid}`}>
        <div>
          <h2 id="facts-title" className={p.h2}>
            What it does. <span className={p.dim}>And never does.</span>
          </h2>
          <p className={`${p.lead} ${s.lead}`}>Every cleanup is a transaction you sign yourself, so nothing happens behind your back.</p>
        </div>
        <dl className={s.list}>
          {FACTS.map((f) => (
            <div key={f.term} className={s.fact} data-fact>
              <dt>{f.term}</dt>
              <dd className={s.value}>{f.value}</dd>
              <dd className={s.note}>{f.note}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
