import { type ReactNode, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useNet } from "../hooks/useNet.ts";
import { useNetLink } from "../hooks/useNetLink.ts";
import { Wordmark } from "../ui/Wordmark.tsx";
import s from "./Nav.module.css";

interface Props {
  narrow?: boolean;
  wide?: boolean;
  center?: ReactNode;
  /** Replaces the network menu. */
  end?: ReactNode;
  /** Pins the page to testnet, so it shows a tag instead of the menu. */
  testnet?: boolean;
}

export function Nav({ narrow, wide, center, end, testnet }: Props) {
  return (
    <header className={s.nav} data-narrow={narrow || undefined} data-wide={wide || undefined} data-center={center ? true : undefined}>
      <Link to="/" aria-label="Molt home" className={s.brand}>
        <Wordmark />
      </Link>
      {center && <div className={s.center}>{center}</div>}
      <div className={s.end}>{testnet ? <span className={s.netTag}>Testnet</span> : (end ?? <NetMenu />)}</div>
    </header>
  );
}

const NETS = [
  { name: "mainnet", label: "Mainnet", note: "Real accounts and real XLM" },
  { name: "testnet", label: "Testnet", note: "Practice accounts with test XLM" },
] as const;

function NetMenu() {
  const net = useNet();
  const to = useNetLink();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={root} className={s.netMenu}>
      <button type="button" className={s.netButton} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)}>
        <span className={s.netKey}>Network</span>
        {net.name === "mainnet" ? "Mainnet" : "Testnet"}
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M3 4.75 6 7.75l3-3" />
        </svg>
      </button>
      {open && (
        <div className={s.menu}>
          {NETS.map((n) => (
            <Link key={n.name} to={to(n.name)} aria-current={net.name === n.name || undefined} onClick={() => setOpen(false)}>
              <b>{n.label}</b>
              <span>{n.note}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
