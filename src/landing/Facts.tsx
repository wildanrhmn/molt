import { useLayoutEffect, useRef } from "react";
import { gsap, reduceMotion } from "../effects/motion.ts";
import p from "./panel.module.css";
import s from "./Facts.module.css";

const ENTRIES = [
  { what: "A token", note: "even one you never asked for" },
  { what: "An open order", note: "on the exchange" },
  { what: "A data entry", note: "a note on the account" },
];

/** What Molt does to an account, and what it won't: five tiles, each showing the thing itself. */
export function Facts() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || reduceMotion()) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top 72%", once: true } });
      tl.from("[data-rise]", { y: 28, opacity: 0, duration: 0.9, stagger: 0.07, ease: "expo.out" }, 0)
        .from("[data-sq]", { backgroundColor: "rgba(15,20,18,0.08)", duration: 0.35, stagger: 0.012, ease: "none" }, 0.5)
        .from("[data-signed]", { y: 10, opacity: 0, duration: 0.6, ease: "expo.out" }, ">-0.1");
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={root} className={p.panel} aria-labelledby="facts-title">
      <div className={p.inner}>
        <div className={s.head}>
          <h2 id="facts-title" className={p.h2} data-rise>
            What it does. <span className={p.dim}>And never does.</span>
          </h2>
          <p className={p.lead} data-rise>
            Every cleanup is a transaction you sign yourself, so nothing happens behind your back.
          </p>
        </div>

        <div className={s.bento}>
          <article className={`${s.tile} ${s.tall}`} data-rise>
            <Top k="Changes per signature" v="Up to 100" note="Even an account with 995 tokens took only 19 signatures." />
            <div className={s.batch} aria-hidden="true">
              <div className={s.squares}>
                {Array.from({ length: 100 }, (_, i) => (
                  <i key={i} data-sq />
                ))}
              </div>
              <span className={s.signed} data-signed>
                <svg viewBox="0 0 16 16" width="14" height="14">
                  <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                100 changes, 1 signature
              </span>
            </div>
          </article>

          <article className={s.tile} data-rise>
            <Top k="Locked per entry" v="0.5 XLM" />
            <ul className={s.entries} aria-hidden="true">
              {ENTRIES.map((e) => (
                <li key={e.what}>
                  <span>
                    {e.what} <small>{e.note}</small>
                  </span>
                  <b>0.5</b>
                </li>
              ))}
            </ul>
          </article>

          <article className={s.tile} data-rise>
            <Top k="Before you sign" v="Read-only" />
            <div className={s.field} aria-hidden="true">
              <span>GDZZHU…V2C6</span>
              <b>Scan</b>
            </div>
            <p className={s.small}>No wallet needed to look. Scanning changes nothing.</p>
          </article>

          <article className={s.tile} data-rise>
            <Top k="Tokens people still buy" v="Never destroyed" />
            <div className={s.choice} aria-hidden="true">
              <span className={s.coin}>A</span>
              <span>
                AQUA <small>Has buyers · sell it or keep it</small>
              </span>
              <span className={s.switch} />
            </div>
            <p className={s.small}>Left off unless you choose to sell.</p>
          </article>

          <article className={s.tile} data-rise>
            <Top k="What Molt keeps" v="Nothing" />
            <dl className={s.zero}>
              <div>
                <dt>Your XLM held</dt>
                <dd>0</dd>
              </div>
              <div>
                <dt>Molt's cut</dt>
                <dd>0%</dd>
              </div>
            </dl>
            <p className={s.small}>You pay the network fee, from 0.00001 XLM a change.</p>
          </article>
        </div>
      </div>
    </section>
  );
}

function Top({ k, v, note }: { k: string; v: string; note?: string }) {
  return (
    <div className={s.top}>
      <span className={s.k}>{k}</span>
      <span className={s.v}>{v}</span>
      {note && <p className={s.note}>{note}</p>}
    </div>
  );
}
