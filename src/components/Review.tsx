import { useState } from "react";
import type { Group, Item } from "../engine/classify.ts";
import { amount, plural, shortAddress, xlm } from "../lib/format.ts";
import s from "./Review.module.css";

const GROUPS: { id: Group; title: string; note: string }[] = [
  { id: "junk", title: "Scam and dead tokens", note: "Worth nothing. Sending them back to their issuer destroys them." },
  { id: "empty", title: "Empty holdings", note: "Nothing in them. Removing one only stops new payments of that token." },
  { id: "expired", title: "Yours to take back", note: "Payments you sent that nobody claimed." },
  { id: "waiting", title: "Waiting for you", note: "Payments sent to you that you haven't claimed." },
  { id: "valued", title: "Worth selling", note: "These have buyers. Left alone unless you choose to sell." },
  { id: "orders", title: "Open orders", note: "Each open order on the exchange holds 0.5 XLM." },
  { id: "data", title: "Stored notes", note: "Text saved on the account. Some apps read these." },
];

const PREVIEW = 8;

interface Props {
  items: Item[];
  on: Set<string>;
  onChange: (ids: string[], value: boolean) => void;
}

export function Review({ items, on, onChange }: Props) {
  return (
    <div className={s.groups}>
      {GROUPS.map((g) => {
        const list = items.filter((i) => i.group === g.id);
        return list.length ? <GroupBlock key={g.id} {...g} list={list} on={on} onChange={onChange} /> : null;
      })}
    </div>
  );
}

function GroupBlock({ title, note, list, on, onChange }: { title: string; note: string; list: Item[] } & Omit<Props, "items">) {
  const [open, setOpen] = useState(false);
  const chosen = list.filter((i) => on.has(i.id));
  const frees = chosen.reduce((n, i) => n + i.frees, 0n);
  const all = chosen.length === list.length;
  const shown = open ? list : list.slice(0, PREVIEW);

  return (
    <section className={s.group}>
      <header className={s.head}>
        <div>
          <h3>
            {title} <span>{list.length.toLocaleString("en-US")}</span>
          </h3>
          <p>{note}</p>
        </div>
        <div className={s.headEnd}>
          <b data-zero={frees <= 0n || undefined}>{frees > 0n ? `+${xlm(frees)} XLM` : `${chosen.length} chosen`}</b>
          <button className={s.all} onClick={() => onChange(list.map((i) => i.id), !all)}>
            {all ? "Clear all" : "Choose all"}
          </button>
        </div>
      </header>
      <ul className={s.rows}>
        {shown.map((i) => (
          <Row key={i.id} item={i} checked={on.has(i.id)} onToggle={(v) => onChange([i.id], v)} />
        ))}
      </ul>
      {list.length > PREVIEW && (
        <button className={s.more} onClick={() => setOpen((o) => !o)}>
          {open ? "Show fewer" : `Show all ${plural(list.length, "item")}`}
        </button>
      )}
    </section>
  );
}

function Row({ item, checked, onToggle }: { item: Item; checked: boolean; onToggle: (v: boolean) => void }) {
  const a = item.action;
  const issuer = "asset" in a && a.asset !== "native" ? a.asset.issuer : null;
  const held = a.type === "burn" || a.type === "sell" ? a.amount : null;
  const scam = item.reason === "Flagged as a scam issuer";

  return (
    <li className={s.row} data-on={checked || undefined}>
      <label className={s.main}>
        <input type="checkbox" checked={checked} onChange={(e) => onToggle(e.target.checked)} />
        <span className={s.box} aria-hidden="true">
          <svg viewBox="0 0 12 12"><path d="M2.5 6.2 5 8.5l4.5-5" /></svg>
        </span>
        <span className={s.what}>
          <span className={s.label}>
            {item.label}
            {issuer && <code>{shortAddress(issuer)}</code>}
          </span>
          <span className={s.reason} data-scam={scam || undefined}>
            {item.reason}
            {held !== null && ` · holds ${amount(held)}`}
          </span>
        </span>
      </label>
      <span className={s.value}>
        {item.gain && (
          <span className={s.gain}>
            {item.group === "valued" ? "≈ " : "+"}
            {amount(item.gain.amount)} {item.gain.asset === "native" ? "XLM" : item.gain.asset.code}
          </span>
        )}
        <span className={s.frees} data-neg={item.frees < 0n || undefined}>
          {item.frees > 0n ? `frees ${xlm(item.frees)}` : item.frees < 0n ? `uses ${xlm(-item.frees)}` : "frees nothing"}
        </span>
      </span>
    </li>
  );
}
