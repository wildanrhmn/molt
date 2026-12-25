import type { Cell } from "../lib/tally.ts";
import s from "./ReserveGrid.module.css";

/** One square per 0.5 XLM the account must hold. Cobalt squares are the ones coming back. */
export function ReserveGrid({ cells, loading, sweep }: { cells: Cell[]; loading?: boolean; sweep?: boolean }) {
  return (
    <div
      className={s.grid}
      data-size={cells.length <= 240 ? "l" : cells.length <= 700 ? "m" : "s"}
      data-loading={loading || undefined} role="img" aria-label={`${cells.length} reserve squares of 0.5 XLM`}>
      {cells.map((c, i) => (
        <i
          key={i}
          data-cell={c}
          style={{
            animationDelay: `${Math.min(i, 400) * 2.5}ms`,
            // A sweep turns cells over one after another instead of all at once.
            transitionDelay: sweep ? `${i * 6}ms` : undefined,
          }}
        />
      ))}
    </div>
  );
}

export function GridLegend() {
  return (
    <ul className={s.legend}>
      <li><i data-cell="free" />Comes back</li>
      <li><i data-cell="keep" />Stays</li>
      <li><i data-cell="held" />Can't be freed here</li>
      <li><i data-cell="base" />Every account keeps 1 XLM</li>
    </ul>
  );
}
