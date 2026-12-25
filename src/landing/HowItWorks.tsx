import { useLayoutEffect, useRef, useState } from "react";
import { gsap, reduceMotion } from "../effects/motion.ts";
import p from "./panel.module.css";
import s from "./HowItWorks.module.css";

// A real mainnet account, read with Molt's engine on 25 Dec 2026 and again on 26 Dec: same result.
const ACCOUNT = "GDZZHU…V2C6";

const STEPS = [
  {
    title: "Paste any address.",
    body: "Molt reads the account straight from the network. No wallet, no signing, and nothing on the account changes.",
  },
  {
    title: "Every token gets a verdict.",
    body: "Scam tokens, tokens whose issuer has gone and worthless dust are set to go. Anything people still buy is left for you to decide.",
  },
  {
    title: "Sign a few times, not a hundred.",
    body: "Up to 100 changes fit in one signature, and your own wallet signs each one. Molt never holds your keys or your XLM.",
  },
  {
    title: "The XLM is yours to spend.",
    body: "Every token removed hands back the 0.5 XLM it held. The only cost is the network fee.",
  },
];

const STATUS = ["Reading", "Sorted", "Signing", "Done"];

// The account's 68.52 XLM as one bar: what it can spend, the 65.50 its junk locks, what stays locked.
// The middle three parts are the verdicts while sorting and the three signatures while signing.
const PARTS = {
  spend: 0.52,
  split: [
    [44, 11, 10.5],
    [25, 25, 15.5],
  ],
  kept: 1.5,
  minimum: 1,
};
const TOTAL = 68.52;
const pct = (v: number) => `${(v / TOTAL) * 100}%`;

type Key = { tone: string; label: string; value: string };

const FACES: { label: string; big: string; unit: string; blue?: boolean; keys: Key[] }[] = [
  {
    label: "Can spend",
    big: "0.52",
    unit: "XLM of 68.52 held",
    keys: [
      { tone: "spend", label: "Spendable", value: "0.52" },
      { tone: "locked", label: "Locked by 134 tokens", value: "67.00" },
      { tone: "minimum", label: "Account minimum", value: "1.00" },
    ],
  },
  {
    label: "Set to go",
    big: "131",
    unit: "of 134 tokens",
    keys: [
      { tone: "scam", label: "Scam tokens · 88", value: "44.00" },
      { tone: "gone", label: "Issuer gone · 22", value: "11.00" },
      { tone: "dead", label: "Worthless · 21", value: "10.50" },
      { tone: "kept", label: "Kept · 3", value: "1.50" },
    ],
  },
  {
    label: "Signatures",
    big: "3",
    unit: "for 261 changes",
    keys: [
      { tone: "free", label: "First · 50 tokens", value: "+25.00" },
      { tone: "free", label: "Second · 50 tokens", value: "+25.00" },
      { tone: "free", label: "Third · 31 tokens", value: "+15.50" },
    ],
  },
  {
    label: "Can spend",
    big: "66.02",
    unit: "XLM, up from 0.52",
    blue: true,
    keys: [
      { tone: "free", label: "Freed", value: "+65.50" },
      { tone: "kept", label: "Still locked", value: "2.50" },
      { tone: "none", label: "Network fee", value: "from 0.0026" },
    ],
  },
];

/** One account from address to freed XLM: steps on the left, one card on the right that follows them. */
export function HowItWorks() {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const mm = gsap.matchMedia(el);
    // Only the wide layout keeps the card in view; on phones each step carries its own card.
    mm.add("(min-width: 901px)", () => {
      el.querySelectorAll("[data-step]").forEach((step, i) => {
        gsap.timeline({
          scrollTrigger: { trigger: step, start: "top 65%", end: "bottom 65%", onToggle: (t) => t.isActive && setActive(i) },
        });
      });
      gsap.fromTo(
        "[data-rail]",
        { scaleY: 0 },
        { scaleY: 1, ease: "none", scrollTrigger: { trigger: "[data-steps]", start: "top 65%", end: "bottom 65%", scrub: true } },
      );
    });
    if (!reduceMotion()) {
      mm.add("(min-width: 0px)", () => {
        gsap.from("[data-rise]", {
          y: 28,
          opacity: 0,
          duration: 0.9,
          stagger: 0.07,
          ease: "expo.out",
          scrollTrigger: { trigger: el, start: "top 75%", once: true },
        });
      });
    }
    return () => mm.revert();
  }, []);

  return (
    <section ref={root} id="how" className={p.panel} aria-labelledby="how-title">
      <div className={p.inner}>
        <h2 id="how-title" className={`${p.h2} ${s.title}`} data-rise>
          From address to XLM back. <span className={p.dim}>In a few signatures.</span>
        </h2>

        <div className={s.layout}>
          <ol className={s.steps} data-steps>
            <span className={s.rail} aria-hidden="true">
              <span data-rail />
            </span>
            {STEPS.map((step, i) => (
              <li key={step.title} className={s.step} data-step data-active={i === active || undefined}>
                <span className={s.num}>{i + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
                <div className={s.inline} aria-hidden="true">
                  <Card step={i} />
                </div>
              </li>
            ))}
          </ol>

          <div className={s.stage} aria-hidden="true">
            <Card step={active} />
            <p className={s.note}>A real account with 134 tokens, read from mainnet.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

/** The sample account at a given step: one figure, one bar that reshapes as the steps go by, and its key. */
function Card({ step }: { step: number }) {
  const widths = PARTS.split[step >= 2 ? 1 : 0];
  return (
    <div className={s.card}>
      <header className={s.cardHead}>
        <span className={s.mono}>{ACCOUNT}</span>
        <span className={s.status} data-done={step === 3 || undefined}>
          {STATUS[step]}
        </span>
      </header>

      <div className={s.faces}>
        {FACES.map((f, i) => (
          <div key={i} className={s.figure} data-shown={i === step || undefined}>
            <span className={s.label}>{f.label}</span>
            <span className={s.big} data-blue={f.blue || undefined}>
              {f.big} <small>{f.unit}</small>
            </span>
          </div>
        ))}
      </div>

      <div className={s.bar} data-at={step}>
        <i data-part="spend" style={{ width: pct(PARTS.spend) }} />
        {widths.map((w, i) => (
          <i key={i} data-part={`j${i}`} style={{ width: pct(w), transitionDelay: step === 2 ? `${i * 0.35}s` : "0s" }} />
        ))}
        <i data-part="kept" style={{ width: pct(PARTS.kept) }} />
        <i data-part="minimum" style={{ width: pct(PARTS.minimum) }} />
      </div>

      <div className={s.faces}>
        {FACES.map((f, i) => (
          <ul key={i} className={s.keys} data-shown={i === step || undefined}>
            {f.keys.map((k) => (
              <li key={k.label}>
                <i data-tone={k.tone} />
                <span>{k.label}</span>
                <b>{k.value}</b>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}

