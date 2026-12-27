import { useEffect, useRef, useState } from "react";
import { gsap, reduceMotion } from "../effects/motion.ts";

export const money = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Glides a number to its new value: up from zero the first time, then quickly between choices. */
export function useGlide(target: number) {
  const [v, setV] = useState(() => (reduceMotion() ? target : 0));
  const now = useRef(v);
  useEffect(() => {
    if (reduceMotion()) return;
    const o = { v: now.current };
    const tween = gsap.to(o, {
      v: target,
      duration: now.current === 0 ? 1.1 : 0.45,
      delay: now.current === 0 ? 0.3 : 0,
      ease: "power2.out",
      onUpdate: () => {
        now.current = o.v;
        setV(o.v);
      },
    });
    return () => {
      tween.kill();
    };
  }, [target]);
  return reduceMotion() ? target : v;
}
