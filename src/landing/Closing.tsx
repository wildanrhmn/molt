import { useLayoutEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { AddressForm } from "../components/AddressForm.tsx";
import { gsap, reduceMotion } from "../effects/motion.ts";
import s from "./Closing.module.css";

// The account from the top of the page: 2 squares the network keeps, 131 Molt frees, 3 the owner keeps.
const SQUARES = [...Array(2).fill("base"), ...Array(131).fill("free"), ...Array(3).fill("keep")];

/** The last word: paste an address. */
export function Closing() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || reduceMotion()) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top 65%", once: true } });
      tl.from("[data-rise]", { y: 28, opacity: 0, duration: 0.9, stagger: 0.08, ease: "expo.out" }, 0).from(
        "[data-sq=free]",
        { backgroundColor: "rgba(238,241,236,0.12)", duration: 0.4, stagger: { each: 0.006, from: "start" }, ease: "none" },
        0.5,
      );
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={root} className={s.night} aria-labelledby="closing-title">
      <div className={s.inner}>
        <div className={s.copy}>
          <h2 id="closing-title" className={s.title} data-rise>
            Your XLM is in there. <span className={s.dim}>Go get it.</span>
          </h2>
          <div className={s.form} data-rise>
            <AddressForm />
          </div>
          <p className={s.alt} data-rise>
            No wallet needed to look. Or <Link to="/demo">try it on a test account</Link>.
          </p>
        </div>

        <figure className={s.field} data-rise aria-hidden="true">
          <div className={s.squares}>
            {SQUARES.map((k, i) => (
              <i key={i} data-sq={k} />
            ))}
          </div>
          <figcaption>Each square holds 0.5 XLM</figcaption>
        </figure>
      </div>
    </section>
  );
}
