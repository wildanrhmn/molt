import { Link } from "react-router-dom";
import { Wordmark } from "../ui/Wordmark.tsx";
import s from "./Footer.module.css";

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#wallets", label: "For wallets" },
  { href: "#answers", label: "Answers" },
  { href: "https://github.com/wildanrhmn/molt", label: "Source code" },
];

export function Footer() {
  return (
    <footer className={s.foot}>
      <Link to="/" className={s.brand} aria-label="Molt home">
        <Wordmark />
      </Link>
      <nav className={s.links} aria-label="Footer">
        {LINKS.map((l) => (
          <a key={l.href} href={l.href}>
            {l.label}
          </a>
        ))}
      </nav>
      <p className={s.note}>Reads straight from the Stellar network. Nothing changes until you sign.</p>
    </footer>
  );
}
