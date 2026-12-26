import { type ReactNode, useEffect, useState } from "react";
import type { Group } from "../engine/classify.ts";
import { reduceMotion } from "../effects/motion.ts";
import { plural, xlm } from "../lib/format.ts";
import { GROUPS } from "../lib/groups.ts";
import type { Square } from "../lib/tally.ts";
import s from "./AccountMap.module.css";

export type Key = Group | "held" | "other" | "base";
const keyOf = (q: Square): Key => q.item?.group ?? (q.cell === "held" ? "held" : q.cell === "base" ? "base" : "other");
const NAMES: Record<Key, string> = {
  ...(Object.fromEntries(GROUPS.map((g) => [g.id, g.title])) as Record<Group, string>),
  held: "Left alone",
  other: "In use",
  base: "Always kept",
};

const cols = (n: number) => (n <= 120 ? 15 : n <= 300 ? 20 : n <= 700 ? 30 : n <= 1500 ? 45 : 60);

interface Props {
  squares: Square[];
  /** A group to light up, pointed at elsewhere on the page. */
  lit?: Key | null;
  legend?: boolean;
  /** Row being pointed at in the review list. */
  pointed: string | null;
  disabled?: boolean;
  onToggle: (id: string, value: boolean) => void;
}

/** One square per 0.5 XLM the account holds back. Point at one to see what it is; click to switch it. */
export function AccountMap({ squares, lit: outside = null, legend: showLegend = true, pointed, disabled, onToggle }: Props) {
  const [lit, setLit] = useState(reduceMotion);
  const [hover, setHover] = useState<number | null>(null);
  const [chip, setChip] = useState<Key | null>(null);
  const focus = chip ?? outside;

  // Squares start grey and turn over in a sweep once the board has landed.
  useEffect(() => {
    const t = setTimeout(() => setLit(true), 250);
    return () => clearTimeout(t);
  }, []);

  const LAST: Key[] = ["held", "other", "base"];
  const keys = [...new Set(squares.map(keyOf))].sort((a, b) => LAST.indexOf(a) - LAST.indexOf(b));
  const counts = new Map<Key, { n: number; items: Set<string>; frees: number }>();
  for (const q of squares) {
    const k = keyOf(q);
    const c = counts.get(k) ?? { n: 0, items: new Set(), frees: 0 };
    c.n++;
    if (q.item) c.items.add(q.item.id);
    if (q.cell === "free") c.frees++;
    counts.set(k, c);
  }

  const at = (e: { target: EventTarget }) => {
    const i = (e.target as HTMLElement).dataset.i;
    return i === undefined ? null : Number(i);
  };
  const q = hover === null ? null : squares[hover];
  const legend = focus && counts.get(focus);

  let readout: ReactNode = "Point at a square to see what it is.";
  if (q)
    readout = (
      <>
        <b>{q.label}</b> {q.reason}
        {q.item && <em data-on={q.cell === "free" || undefined}>{q.cell === "free" ? `frees ${xlm(q.item.frees)} · click to keep` : "kept · click to free it"}</em>}
      </>
    );
  else if (focus && legend)
    readout = legend.items.size
      ? `${NAMES[focus]}: ${plural(legend.items.size, "item")}, ${legend.frees ? `freeing ${xlm(BigInt(legend.frees) * 5_000_000n)} XLM` : "none chosen"}`
      : `${NAMES[focus]}: ${plural(legend.n, "square")} of 0.5 XLM`;

  function jump(k: Key) {
    const el = document.getElementById(k === "held" ? "left-alone" : `group-${k}`);
    el?.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" });
  }

  return (
    <div className={s.map}>
      <div
        className={s.squares}
        style={{ "--cols": cols(squares.length) } as React.CSSProperties}
        data-lit={lit || undefined}
        data-focus={focus ?? undefined}
        data-disabled={disabled || undefined}
        role="img"
        aria-label={`${squares.length} squares of 0.5 XLM, ${squares.filter((x) => x.cell === "free").length} coming back`}
        onPointerOver={(e) => setHover(at(e))}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => {
          const i = at(e);
          const item = i === null ? undefined : squares[i].item;
          if (item && !disabled) onToggle(item.id, squares[i!].cell !== "free");
        }}
      >
        {squares.map((sq, i) => (
          <i
            key={i}
            data-i={i}
            data-cell={sq.cell}
            data-k={keyOf(sq)}
            data-item={sq.item ? true : undefined}
            data-on={(hover !== null && squares[hover].item && squares[hover].item === sq.item) || (pointed !== null && sq.item?.id === pointed) || undefined}
            style={{ "--i": Math.min(i, 300) } as React.CSSProperties}
          />
        ))}
      </div>

      <p className={s.readout}>{readout}</p>

      {showLegend && (
      <ul className={s.legend}>
        {keys.map((k) => (
          <li key={k}>
            <button
              type="button"
              data-k={k}
              data-off={(counts.get(k)!.items.size > 0 && counts.get(k)!.frees === 0) || undefined}
              onPointerEnter={() => setChip(k)}
              onPointerLeave={() => setChip(null)}
              onFocus={() => setChip(k)}
              onBlur={() => setChip(null)}
              onClick={() => k !== "other" && k !== "base" && jump(k)}
              data-static={k === "other" || k === "base" || undefined}
            >
              <i aria-hidden="true" />
              {NAMES[k]}
              <b>{(counts.get(k)!.items.size || counts.get(k)!.n).toLocaleString("en-US")}</b>
            </button>
          </li>
        ))}
      </ul>
      )}
    </div>
  );
}
