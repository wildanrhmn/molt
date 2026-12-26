import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { gsap, reduceMotion } from "../effects/motion.ts";
import s from "./Home.module.css";
import { SAMPLE_TOKENS as T } from "./sampleTokens.ts";

type Kind = keyof typeof T | "base";
type Group = "scam" | "gone" | "worthless" | "stays" | "base";

const REASON: Record<Kind, string> = {
  scam: "Flagged as a scam issuer",
  gone: "Its issuer closed their account",
  dust: "Worth under 0.01 XLM",
  nobid: "Nobody buys it",
  trades: "Empty, but it still trades, so it stays",
  valued: "Has buyers, so it stays unless you sell",
  base: "Part of the 1 XLM every account keeps",
};
const GROUP: Record<Kind, Group> = { scam: "scam", gone: "gone", dust: "worthless", nobid: "worthless", trades: "stays", valued: "stays", base: "base" };

const squares: { kind: Kind; label: string }[] = [
  { kind: "base", label: "Base reserve" },
  { kind: "base", label: "Base reserve" },
  ...(Object.keys(T) as (keyof typeof T)[]).flatMap((kind) => T[kind].map((label) => ({ kind, label }))),
];
const count = (g: Group) => squares.filter((q) => GROUP[q.kind] === g).length;

const LEGEND: { group: Group; name: string; about: string }[] = [
  { group: "scam", name: "Flagged scams", about: `${count("scam")} tokens from issuers on the scam list` },
  { group: "gone", name: "Issuer gone", about: `${count("gone")} tokens whose issuer closed their account` },
  { group: "worthless", name: "Worth nothing", about: `${count("worthless")} tokens worth under 0.01 XLM, or that nobody buys` },
  { group: "stays", name: "Stay", about: `${count("stays")} tokens that still trade. Molt leaves them to you` },
  { group: "base", name: "Always kept", about: "The 1 XLM every account must keep" },
];

const FREES = 65.5;

/** Every token on a real account, one square each. Hover to see what Molt makes of it. */
export function XRay({ to }: { to: string }) {
  const [lit, setLit] = useState(reduceMotion);
  const [focus, setFocus] = useState<Group | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const figure = useRef<HTMLParagraphElement>(null);

  // The squares turn blue in a sweep while the figure counts up to match.
  useEffect(() => {
    if (reduceMotion()) return;
    const n = { v: 0 };
    const tween = gsap.to(n, {
      v: FREES,
      duration: 1.1,
      delay: 0.45,
      ease: "power2.out",
      onStart: () => setLit(true),
      onUpdate: () => {
        if (figure.current) figure.current.firstChild!.textContent = n.v.toFixed(2);
      },
    });
    return () => {
      tween.kill();
    };
  }, []);

  const q = hover === null ? null : squares[hover];
  const legend = focus && LEGEND.find((l) => l.group === focus);
  const readout = q ? (
    <>
      <b>{q.label}</b> {REASON[q.kind]}
      {GROUP[q.kind] !== "stays" && q.kind !== "base" && <em>frees 0.50 XLM</em>}
    </>
  ) : legend ? (
    legend.about
  ) : (
    "Point at a square to see what it is."
  );

  return (
    <div className={s.xray} data-in>
      <div className={s.sideHead}>
        <span>A real account on mainnet</span>
        <code>GDZZ…V2C6</code>
      </div>

      <p className={s.sideKey}>Molt can free</p>
      <p className={s.big} ref={figure}>
        {lit || reduceMotion() ? FREES.toFixed(2) : "0.00"}
        <small>XLM</small>
      </p>
      <p className={s.sub}>131 of its 134 tokens are scams or worth nothing.</p>

      <div className={s.squares} data-lit={lit || undefined} data-focus={focus ?? undefined} onPointerLeave={() => setHover(null)} aria-hidden="true">
        {squares.map((sq, i) => (
          <i
            key={i}
            data-kind={sq.kind}
            data-group={GROUP[sq.kind]}
            data-on={hover === i || undefined}
            style={{ "--i": i } as React.CSSProperties}
            onPointerEnter={() => setHover(i)}
          />
        ))}
      </div>

      <p className={s.readout}>{readout}</p>

      <ul className={s.legend}>
        {LEGEND.map((l) => (
          <li key={l.group}>
            <button
              type="button"
              data-group={l.group}
              aria-pressed={focus === l.group}
              onPointerEnter={() => setFocus(l.group)}
              onPointerLeave={() => setFocus(null)}
              onFocus={() => setFocus(l.group)}
              onBlur={() => setFocus(null)}
            >
              <i aria-hidden="true" />
              {l.group !== "base" && <b>{count(l.group)}</b>}
              {l.name}
            </button>
          </li>
        ))}
      </ul>

      <div className={s.sideFoot}>
        <Link to={to} className={s.open}>
          Scan this account live
          <svg width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M4 9h10M10 5l4 4-4 4" />
          </svg>
        </Link>
        <span>Read on 26 Dec 2026</span>
      </div>
    </div>
  );
}
