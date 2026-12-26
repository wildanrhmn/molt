import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useNet } from "../hooks/useNet.ts";
import { Wordmark } from "../ui/Wordmark.tsx";
import s from "./Nav.module.css";

export function Nav({ narrow, center, end, testnet }: { narrow?: boolean; center?: ReactNode; end?: ReactNode; testnet?: boolean }) {
  const net = useNet();
  return (
    <header className={s.nav} data-narrow={narrow || undefined}>
      <Link to="/" aria-label="Molt home" className={s.brand}>
        <Wordmark />
      </Link>
      {center && <div className={s.center}>{center}</div>}
      <div className={s.end}>{testnet || net.name === "testnet" ? <span className={s.netTag}>Testnet</span> : end}</div>
    </header>
  );
}
