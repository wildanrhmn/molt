import { useLayoutEffect, useRef } from "react";
import { AddressForm } from "../components/AddressForm.tsx";
import { gsap, reduceMotion, SplitText } from "../effects/motion.ts";
import { Specimen } from "./Specimen.tsx";
import s from "./Hero.module.css";

export function Hero() {
  const root = useRef<HTMLElement>(null);

  // Words tip up into place, the copy follows, and the account rises in under them.
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || reduceMotion()) return;
    const ctx = gsap.context(() => {
      const split = SplitText.create(el.querySelectorAll("h1 [data-line]"), { type: "words" });
      gsap
        .timeline({ defaults: { ease: "expo.out" } })
        .from(split.words, { yPercent: 50, rotateX: -45, opacity: 0, transformOrigin: "50% 100%", duration: 0.9, stagger: 0.05 }, 0.1)
        .from("[data-hero=copy]", { y: 14, opacity: 0, duration: 0.6, stagger: 0.08, ease: "power3.out" }, 0.35)
        .from("[data-hero=card]", { y: 80, opacity: 0, duration: 1.2 }, 0.45);
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={root} className={s.hero} aria-labelledby="hero-title">
      <div className={s.inner}>
        <div className={s.top}>
          <h1 id="hero-title" className={s.title}>
            <span data-line>Get back the XLM</span> <span data-line className={s.dim}>your account can't spend.</span>
          </h1>
          <div className={s.side}>
            <p className={s.lead} data-hero="copy">
              Every token on a Stellar account locks 0.5 XLM, the scam ones you never asked for included. Molt finds the
              dead weight and frees it in as few signatures as it takes.
            </p>
            <div data-hero="copy">
              <AddressForm />
              <p className={s.fine}>Read-only. No wallet needed to look.</p>
            </div>
          </div>
        </div>
        <Specimen />
      </div>
    </section>
  );
}
