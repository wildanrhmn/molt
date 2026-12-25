import { useLayoutEffect, useRef } from "react";
import { gsap, reduceMotion } from "../effects/motion.ts";
import p from "./panel.module.css";
import s from "./Answers.module.css";

const FREES = [
  ["Scam tokens", "sent back to their issuer"],
  ["Tokens nobody buys", "including ones whose issuer left"],
  ["Empty token lines", "kept if the token still trades"],
  ["Open orders and data entries", "if you switch them on"],
  ["Payments you sent that nobody claimed", "once they're yours to take back"],
  ["Payments waiting for you", "claimed, with scam ones skipped"],
];

const LEAVES = [
  ["Tokens worth something", "sold only if you choose to"],
  ["Tokens frozen by their issuer", "the network won't move them"],
  ["Pool shares", "withdraw in the app you joined with"],
  ["1 XLM", "every account must keep"],
];

const QUESTIONS = [
  {
    q: "Can Molt touch my funds?",
    a: "No. Molt has no server and never sees your keys. It reads your account from the network, builds each transaction in your browser and hands it to your wallet. Nothing happens until you sign.",
  },
  {
    q: "How does it know a token is a scam?",
    a: "It checks the issuer against 17,938 accounts that the public Stellar directory marks as malicious or unsafe. Tokens from anyone else are judged by the market: if nobody buys them, they're worthless.",
  },
  {
    q: "What does sending a token back to its issuer do?",
    a: "It destroys it. On Stellar, tokens paid to their issuer stop existing, which empties the line so it can be removed. It works even when the issuer has closed their account.",
  },
  {
    q: "Can I get a token back later?",
    a: "Yes. Removing a token line only removes your account's slot for it. Add the token again in any wallet, for the same 0.5 XLM.",
  },
];

/** What Molt frees, what it won't touch, and the questions people ask first. */
export function Answers() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || reduceMotion()) return;
    const ctx = gsap.context(() => {
      gsap.from("[data-rise]", {
        y: 28,
        opacity: 0,
        duration: 0.9,
        stagger: 0.08,
        ease: "expo.out",
        scrollTrigger: { trigger: el, start: "top 70%", once: true },
      });
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={root} id="answers" className={p.panel} aria-labelledby="answers-title">
      <div className={p.inner}>
        <div className={s.layout}>
          <div className={s.left}>
            <h2 id="answers-title" className={p.h2} data-rise>
              Straight answers. <span className={p.dim}>Including what it can't do.</span>
            </h2>
            <div className={s.faq} data-rise>
              {QUESTIONS.map((x, i) => (
                <details key={x.q} name="answers" open={i === 0}>
                  <summary>
                    {x.q}
                    <i aria-hidden="true" />
                  </summary>
                  <p>{x.a}</p>
                </details>
              ))}
            </div>
          </div>

          <div className={s.lists}>
            <List title="What it frees" items={FREES} tone="frees" />
            <List title="What it leaves alone" items={LEAVES} tone="leaves" />
          </div>
        </div>
      </div>
    </section>
  );
}

function List({ title, items, tone }: { title: string; items: string[][]; tone: "frees" | "leaves" }) {
  return (
    <div className={s.card} data-tone={tone} data-rise>
      <h3>{title}</h3>
      <ul>
        {items.map(([what, note]) => (
          <li key={what}>
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              {tone === "frees" ? (
                <path d="M3.5 8.5l3 3 6-7" />
              ) : (
                <path d="M4 8h8" />
              )}
            </svg>
            <span>
              {what} <small>{note}</small>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
