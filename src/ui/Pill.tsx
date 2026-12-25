import type { ButtonHTMLAttributes } from "react";
import { Link, type LinkProps } from "react-router-dom";
import s from "./ui.module.css";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: "primary" | "ghost" | "ink";
  block?: boolean;
  busy?: boolean;
};

export function Pill({ tone = "primary", block, busy, disabled, className, children, ...rest }: Props) {
  return (
    <button
      className={`${s.pill} ${s[tone]} ${block ? s.block : ""} ${className ?? ""}`}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...rest}
    >
      {children}
      {busy && <span className={s.dots} aria-hidden="true"><i /><i /><i /></span>}
    </button>
  );
}

/** A link that looks like a pill, for actions that go somewhere rather than do something. */
export function PillLink({ tone = "primary", className, ...rest }: LinkProps & { tone?: "primary" | "ghost" | "ink" }) {
  return <Link className={`${s.pill} ${s[tone]} ${className ?? ""}`} {...rest} />;
}
