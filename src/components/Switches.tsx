import type { Group, Item } from "../engine/classify.ts";
import { amount, plural, xlm } from "../lib/format.ts";
import { GROUPS } from "../lib/groups.ts";
import s from "./Switches.module.css";

interface Props {
  items: Item[];
  on: Set<string>;
  disabled?: boolean;
  onChange: (ids: string[], value: boolean) => void;
  /** The group under the pointer, so the map can light it up. */
  onPoint: (g: Group | null) => void;
  onOpen: (g: Group) => void;
}

/** A token the group brings in when it frees no XLM, like a payment waiting to be claimed. */
const token = (list: Item[]) => {
  const g = list.find((i) => i.gain && i.gain.asset !== "native")?.gain;
  return g && g.asset !== "native" ? `+${amount(g.amount)} ${g.asset.code}` : "";
};

const worth = (list: Item[]) => list.reduce((n, i) => n + i.frees + (i.gain?.asset === "native" ? i.gain.amount : 0n), 0n);

/** One switch per kind of thing Molt found. The full list lives behind each name. */
export function Switches({ items, on, disabled, onChange, onPoint, onOpen }: Props) {
  const groups = GROUPS.map((g) => ({ ...g, list: items.filter((i) => i.group === g.id) })).filter((g) => g.list.length);

  return (
    <ul className={s.list} onPointerLeave={() => onPoint(null)}>
      {groups.map((g) => {
        const chosen = g.list.filter((i) => on.has(i.id));
        const all = chosen.length === g.list.length;
        const some = chosen.length > 0;
        const value = some ? worth(chosen) : worth(g.list);
        return (
          <li key={g.id} data-on={some || undefined} onPointerEnter={() => onPoint(g.id)}>
            <button
              type="button"
              role="switch"
              className={s.switch}
              aria-checked={some}
              aria-label={g.title}
              disabled={disabled}
              data-part={(some && !all) || undefined}
              onClick={() =>
                onChange(
                  g.list.map((i) => i.id),
                  !all,
                )
              }
            >
              <span />
            </button>
            <button type="button" className={s.name} onClick={() => onOpen(g.id)}>
              <b>{g.title}</b>
              <span>{some && !all ? `${chosen.length} of ${plural(g.list.length, g.unit)}` : plural(g.list.length, g.unit)}</span>
            </button>
            <em>{value > 0n ? `+${xlm(value)}` : token(some ? chosen : g.list)}</em>
          </li>
        );
      })}
    </ul>
  );
}
