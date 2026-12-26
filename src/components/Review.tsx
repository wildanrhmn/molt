import { useEffect, useRef, useState } from "react";
import type { Group, Held, Item } from "../engine/classify.ts";
import { reduceMotion } from "../effects/motion.ts";
import type { Network } from "../engine/network.ts";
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

const explorer = (net: Network) => `https://stellar.expert/explorer/${net.name === "mainnet" ? "public" : "testnet"}`;

interface Props {
  net: Network;
  items: Item[];
  on: Set<string>;
  onChange: (ids: string[], value: boolean) => void;
}

export function Review({ net, items, on, onChange }: Props) {
  const groups = GROUPS.map((g) => ({ ...g, list: items.filter((i) => i.group === g.id) })).filter((g) => g.list.length);
  const [active, setActive] = useState(groups[0]?.id);
  const root = useRef<HTMLDivElement>(null);

  // The contents column follows whichever group is in the middle of the screen.
  useEffect(() => {
    const sections = root.current?.querySelectorAll<HTMLElement>("[data-group]");
    if (!sections?.length) return;
    const seen = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.getAttribute("data-group") as Group);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    sections.forEach((el) => seen.observe(el));
    return () => seen.disconnect();
  }, [groups.length]);

  return (
    <div ref={root} className={s.review} data-single={groups.length < 2 || undefined}>
      {groups.length > 1 && (
        <nav className={s.toc} aria-label="What Molt found">
          <p className={s.tocHead}>What Molt found</p>
          {groups.map((g) => {
            const chosen = g.list.filter((i) => on.has(i.id));
            const frees = chosen.reduce((n, i) => n + i.frees, 0n);
            return (
              <a
                key={g.id}
                href={`#group-${g.id}`}
                aria-current={active === g.id || undefined}
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById(`group-${g.id}`)?.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth" });
                }}
              >
                <span>{g.title}</span>
                <i>{plural(g.list.length, "item")}</i>
                <b data-zero={frees <= 0n || undefined}>
                  {frees > 0n ? `+${xlm(frees)}` : chosen.length ? `${chosen.length} chosen` : "Off"}
                </b>
              </a>
            );
          })}
        </nav>
      )}
      <div className={s.groups}>
        {groups.map((g) => (
          <GroupBlock key={g.id} {...g} net={net} on={on} onChange={onChange} />
        ))}
      </div>
    </div>
  );
}

function GroupBlock({ id, title, note, list, net, on, onChange }: { id: Group; title: string; note: string; list: Item[] } & Omit<Props, "items">) {
  const [open, setOpen] = useState(false);
  const chosen = list.filter((i) => on.has(i.id));
  const frees = chosen.reduce((n, i) => n + i.frees, 0n);
  const all = chosen.length === list.length;
  const shown = open ? list : list.slice(0, PREVIEW);

  return (
    <section id={`group-${id}`} className={s.group} data-group={id}>
      <header className={s.head}>
        <div>
          <h3>
            {title} <span>{list.length.toLocaleString("en-US")}</span>
          </h3>
          <p>{note}</p>
        </div>
        <div className={s.headEnd}>
          <b data-zero={frees <= 0n || undefined}>{frees > 0n ? `+${xlm(frees)} XLM` : `${chosen.length} chosen`}</b>
          <button type="button" className={s.all} onClick={() => onChange(list.map((i) => i.id), !all)}>
            {all ? "Clear all" : "Choose all"}
          </button>
        </div>
      </header>
      <ul className={s.rows}>
        {shown.map((i) => (
          <Row key={i.id} item={i} net={net} checked={on.has(i.id)} onToggle={(v) => onChange([i.id], v)} />
        ))}
      </ul>
      {list.length > PREVIEW && (
        <button type="button" className={s.more} onClick={() => setOpen((o) => !o)}>
          {open ? "Show fewer" : `Show all ${plural(list.length, "item")}`}
        </button>
      )}
    </section>
  );
}

function Row({ item, net, checked, onToggle }: { item: Item; net: Network; checked: boolean; onToggle: (v: boolean) => void }) {
  const a = item.action;
  const asset = "asset" in a && a.asset !== "native" ? a.asset : null;
  const held = a.type === "burn" || a.type === "sell" ? a.amount : null;
  const scam = item.reason === "Flagged as a scam issuer";

  return (
    <li className={s.row} data-on={checked || undefined}>
      <label className={s.main}>
        <input type="checkbox" checked={checked} onChange={(e) => onToggle(e.target.checked)} />
        <span className={s.box} aria-hidden="true">
          <svg viewBox="0 0 12 12">
            <path d="M2.5 6.2 5 8.5l4.5-5" />
          </svg>
        </span>
        <span className={s.what}>
          <span className={s.label}>{item.label}</span>
          <span className={s.reason} data-scam={scam || undefined}>
            {item.reason}
            {held !== null && ` · holds ${amount(held)}`}
          </span>
        </span>
      </label>
      {asset && (
        <a className={s.issuer} href={`${explorer(net)}/asset/${asset.code}-${asset.issuer}`} target="_blank" rel="noreferrer" title="See this token on the explorer">
          {shortAddress(asset.issuer)} ↗
        </a>
      )}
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

/** What Molt found but won't touch, and where its verdicts come from. */
export function LeftAlone({ held, spam, flaggedAsOf }: { held: Held[]; spam: number; flaggedAsOf: string }) {
  return (
    <section className={s.alone}>
      <div className={s.aloneHead}>
        <h3>Left alone</h3>
        <p>Found on this account, and not Molt's to remove.</p>
      </div>
      <ul className={s.aloneRows}>
        {held.map((h) => (
          <li key={h.label + h.reason}>
            <span className={s.stay} aria-hidden="true" />
            <span className={s.what}>
              <span className={s.label}>{h.label}</span>
              <span className={s.reason}>{h.reason}</span>
            </span>
            <span className={s.frees}>holds {xlm(h.locked)}</span>
          </li>
        ))}
        {spam > 0 && (
          <li>
            <span className={s.stay} aria-hidden="true" />
            <span className={s.what}>
              <span className={s.label}>{plural(spam, "unclaimed payment")}</span>
              <span className={s.reason}>Worthless tokens sent to this account. They cost it nothing, and claiming them would.</span>
            </span>
            <span className={s.frees}>costs nothing</span>
          </li>
        )}
      </ul>
      <p className={s.source}>
        Scam issuers come from the Stellar Expert directory as of {flaggedAsOf}. Prices come from the Stellar DEX and AMMs at
        the time of the scan.
      </p>
    </section>
  );
}
