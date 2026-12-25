import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useNet } from "../hooks/useNet.ts";
import { Wordmark } from "../ui/Wordmark.tsx";
import s from "./Nav.module.css";

export function Nav({ narrow, end, testnet }: { narrow?: boolean; end?: ReactNode; testnet?: boolean }) {
  const net = useNet();
  return (
    <header className={s.nav} data-narrow={narrow || undefined}>
      <Link to="/" aria-label="Molt home">
        <Wordmark />
      </Link>
      {testnet || net.name === "testnet" ? <span className={s.netTag}>Testnet</span> : end}
    </header>
  );
}
