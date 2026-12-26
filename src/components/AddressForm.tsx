import { StrKey } from "@stellar/stellar-sdk";
import { type FormEvent, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { go } from "../lib/go.ts";
import { Pill } from "../ui/Pill.tsx";
import s from "./AddressForm.module.css";

export function AddressForm({ initial = "", compact, large, className }: { initial?: string; compact?: boolean; large?: boolean; className?: string }) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const [params] = useSearchParams();

  function submit(e: FormEvent) {
    e.preventDefault();
    const a = value.trim().toUpperCase();
    if (a.startsWith("M")) return setError("That's a muxed address. Use the G address it belongs to.");
    if (!StrKey.isValidEd25519PublicKey(a)) return setError("That isn't a Stellar address. They start with G and are 56 characters long.");
    setError(null);
    go(navigate, { pathname: `/scan/${a}`, search: params.toString() });
  }

  return (
    <form className={`${s.form} ${className ?? ""}`} data-compact={compact || undefined} data-large={large || undefined} onSubmit={submit} noValidate>
      <div className={s.field}>
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Paste a Stellar address, G…"
          aria-label="Stellar address"
          aria-invalid={!!error || undefined}
          spellCheck={false}
          autoComplete="off"
        />
        <Pill type="submit">Scan</Pill>
      </div>
      {error && <p className={s.error} role="alert">{error}</p>}
    </form>
  );
}
