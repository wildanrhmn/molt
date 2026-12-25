import { type PointerEvent, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { gsap, reduceMotion, ScrollTrigger } from "../effects/motion.ts";
import { shortAddress } from "../lib/format.ts";
import sample from "./sample.json";
import s from "./Specimen.module.css";

// A real mainnet account, scanned with Molt's own engine: one square per 0.5 XLM it has locked.
const SCAM = 1;
const freed = sample.cells.filter((c) => c[2] === 1).length;
const scams = sample.cells.filter((c) => c[2] === 1 && c[1] === SCAM).length;
const spendable = Number(sample.holds) - Number(sample.locked);
const SWEEP = 1.6;
// Squares take a beat to turn over, so the line and counters trail the CSS sweep slightly.
const LAG = 0.3;

type Tip = { x: number; y: number; label: string; reason: string; back: boolean };

export function Specimen() {
  const root = useRef<HTMLElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const spend = useRef<HTMLSpanElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);

  // The scan passes left to right; everything behind it that Molt can drop turns over to "comes back".
  useLayoutEffect(() => {
    const el = root.current;
    const f = field.current;
    if (!el || !f) return;
    const shed = () => el.setAttribute("data-shed", "");
    if (reduceMotion()) {
      shed();
      if (count.current) count.current.textContent = Number(sample.frees).toFixed(2);
      if (spend.current) spend.current.textContent = (spendable + Number(sample.frees)).toFixed(2);
      return;
    }
    const cols = parseInt(getComputedStyle(f).getPropertyValue("--cols")) || 1;
    f.querySelectorAll<HTMLElement>("[data-cell]").forEach((c, i) => {
      const d = `${((i % cols) / cols) * SWEEP * 1000}ms`;
      c.style.transitionDelay = d;
      c.style.animationDelay = d;
    });
    const n = { v: 0 };
    const born = performance.now();
    const ctx = gsap.context(() => {
      const tl = gsap
        .timeline({ paused: true })
        .call(shed)
        .fromTo(line.current, { left: "0%", opacity: 1 }, { left: "100%", duration: SWEEP, ease: "none" }, LAG)
        .to(line.current, { opacity: 0, duration: 0.3 })
        .to(
          n,
          {
            v: Number(sample.frees),
            duration: SWEEP,
            ease: "none",
            onUpdate: () => {
              if (count.current) count.current.textContent = n.v.toFixed(2);
              if (spend.current) spend.current.textContent = (spendable + n.v).toFixed(2);
            },
          },
          LAG,
        );
      // Plays once the field is on screen, and never before the hero has finished arriving.
      ScrollTrigger.create({
        trigger: f,
        start: "top 85%",
        once: true,
        onEnter: () => gsap.delayedCall(Math.max(0.3, 1.5 - (performance.now() - born) / 1000), () => tl.play()),
      });
    }, el);
    return () => ctx.revert();
  }, []);

  function point(e: PointerEvent<HTMLDivElement>) {
    const t = e.target as HTMLElement;
    const i = t.dataset.cell;
    if (i === undefined) return setTip(null);
    const [label, r, back] = sample.cells[Number(i)];
    const box = root.current!.getBoundingClientRect();
    const x = Math.min(Math.max(e.clientX - box.left, 130), box.width - 130);
    setTip({ x, y: t.getBoundingClientRect().top - box.top, label: String(label), reason: sample.reasons[Number(r)], back: back === 1 });
  }

  return (
    <figure ref={root} className={s.specimen} data-hero="card">
      <figcaption className={s.head}>
        <div className={s.who}>
          <span>One real account, scanned 25 Dec</span>
          <span className={s.dim}>
            <Link to={`/scan/${sample.address}`} className={s.addr}>
              {shortAddress(sample.address)}
            </Link>{" "}
            · {sample.tokens} tokens · {sample.signatures} signatures to clean
          </span>
        </div>
        <div className={s.nums}>
          <div>
            <span className={s.k}>Can spend</span>
            <span className={s.v}>
              <span ref={spend}>{spendable.toFixed(2)}</span>
              <small>XLM</small>
            </span>
          </div>
          <div className={s.back}>
            <span className={s.k}>Comes back</span>
            <span className={s.v}>
              +<span ref={count}>0.00</span>
              <small>XLM</small>
            </span>
          </div>
        </div>
      </figcaption>

      <div ref={field} className={s.field} onPointerMove={point} onPointerLeave={() => setTip(null)} aria-hidden="true">
        {sample.cells.map((c, i) => (
          <i key={i} data-cell={i} data-back={c[2] === 1 || undefined} data-scam={c[1] === SCAM || undefined} data-stay={c[2] === 0 || undefined} />
        ))}
        <span ref={line} className={s.line} />
      </div>

      {tip && (
        <div className={s.tip} style={{ left: tip.x, top: tip.y }} role="status">
          <b>{tip.label}</b>
          <span>{tip.reason}</span>
          <em data-back={tip.back || undefined}>{tip.back ? "0.5 XLM comes back" : "Stays"}</em>
        </div>
      )}

      <div className={s.foot}>
        <span className={s.key}>
          <i data-back /> {scams} scam tokens
        </span>
        <span className={s.key}>
          <i data-dead /> {freed - scams} dead or worthless
        </span>
        <span className={s.key}>
          <i data-stay /> {sample.cells.length - freed} stay
        </span>
        <span className={`${s.dim} ${s.hint}`}>Point at any square to see what it is.</span>
        <Link to={`/scan/${sample.address}`} className={s.live}>
          Scan it live
        </Link>
      </div>
    </figure>
  );
}
