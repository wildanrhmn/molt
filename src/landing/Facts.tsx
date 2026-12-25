import { useRef } from "react";
import { useInView } from "../hooks/useInView.ts";
import s from "./Facts.module.css";

const FACTS = [
  { big: "0.5 XLM", line: "Locked by every token, open order and note on an account." },
  { big: "100", line: "Changes in one signature. Even 995 tokens took only 19." },
  { big: "Read-only", line: "Until you sign. Scanning any address needs no wallet." },
  { big: "Never", line: "Destroys a token that has buyers. Those are offered for sale, off by default." },
];

export function Facts() {
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref);
  return (
    <section ref={ref} className={s.facts} data-in={seen || undefined} aria-label="How Molt works, in short">
      {FACTS.map((f, i) => (
        <div key={f.big} className={s.fact} style={{ transitionDelay: `${i * 90}ms` }}>
          <b>{f.big}</b>
          <p>{f.line}</p>
        </div>
      ))}
    </section>
  );
}
