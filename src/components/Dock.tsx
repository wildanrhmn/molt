import { useNavigate, useSearchParams } from "react-router-dom";
import type { Item } from "../engine/classify.ts";
import type { Network } from "../engine/network.ts";
import { type FreeStatus, txLink } from "../hooks/useFree.ts";
import { amount, plural, shortAddress, xlm } from "../lib/format.ts";
import type { Totals } from "../lib/tally.ts";
import type { Signer } from "../lib/wallet.ts";
import { Pill } from "../ui/Pill.tsx";
import s from "./Dock.module.css";

interface Props {
  /** Sits at the foot of a light column instead of floating over the page. */
  rail?: boolean;
  net: Network;
  totals: Totals;
  signatures: number;
  /** Tokens still being checked; nothing can be signed until they're done. */
  pending: number;
  status: FreeStatus;
  onConnect: () => void;
  onFree: (signer: Signer, items: Item[]) => void;
  onRescan: () => void;
}

type Seg = "done" | "now" | "todo" | "failed";

export function Dock({ rail, net, totals: t, signatures, pending, status, onConnect, onFree, onRescan }: Props) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const none = t.chosen.length === 0;
  const extras = [
    t.gains > 0n && `+${xlm(t.gains)} XLM from sales and claims`,
    ...t.tokens.map((k) => `+${amount(k.amount)} ${k.code}`),
  ].filter(Boolean);
  const headline = t.frees > 0n ? `Free ${xlm(t.frees)} XLM` : none ? "Nothing chosen" : plural(t.chosen.length, "item");

  // One segment per transaction the wallet will be asked to sign.
  let segs: Seg[] = Array(signatures).fill("todo");
  let title = headline;
  let sub = [...extras, signatures > 0 && plural(signatures, "signature")].filter(Boolean).join(" · ");
  let action = (
    <Pill disabled={none} onClick={onConnect}>
      Connect wallet to free it
    </Pill>
  );
  let second = null;

  if (pending > 0 && (status.phase === "idle" || status.phase === "ready")) {
    segs = [];
    title = `${headline} so far`;
    sub = `Checking ${plural(pending, "more token")} for buyers`;
    action = <Pill busy>Checking</Pill>;
  } else
    switch (status.phase) {
      case "connecting":
        sub = "Pick a wallet and approve the connection";
        action = <Pill busy>Connecting</Pill>;
        break;
      case "mismatch":
        segs = [];
        title = `That wallet is ${shortAddress(status.wallet)}`;
        sub = "It isn't the account you scanned. Connect that one, or scan this one instead.";
        second = (
          <button type="button" className={s.quiet} onClick={onConnect}>
            Use another wallet
          </button>
        );
        action = <Pill onClick={() => navigate({ pathname: `/scan/${status.wallet}`, search: params.toString() })}>Scan this wallet</Pill>;
        break;
      case "ready":
        sub = [
          status.signer.kind === "test" ? "Signs with this test account's key" : `Signs with ${shortAddress(status.signer.address)}`,
          ...extras,
        ].join(" · ");
        action = (
          <Pill disabled={none} onClick={() => onFree(status.signer, t.chosen)}>
            {status.signer.kind === "test" ? "Free it" : signatures > 1 ? `Sign ${signatures} transactions` : "Sign and free"}
          </Pill>
        );
        break;
      case "working":
        segs = Array.from({ length: status.total }, (_, i) => (i < status.hashes.length ? "done" : i === status.hashes.length ? "now" : "todo"));
        title = status.total > 1 ? `${status.sending ? "Sending" : "Signing"} ${status.step} of ${status.total}` : status.sending ? "Sending" : "Signing";
        sub = status.sending || status.signer.kind === "test" ? "Waiting for the network" : "Approve it in your wallet";
        action = <Pill busy>{status.sending ? "Sending" : "Waiting"}</Pill>;
        break;
      case "failed": {
        const sent = status.hashes.length;
        segs = Array.from({ length: status.total }, (_, i) => (i < sent ? "done" : i === sent ? "failed" : "todo"));
        title = sent ? `${sent} of ${status.total} went through` : "Nothing was sent";
        sub = status.message;
        action = <Pill onClick={onRescan}>{sent ? "Scan again to finish" : "Scan again"}</Pill>;
        if (sent)
          second = (
            <span className={s.sent}>
              {status.hashes.map((h, i) => (
                <a key={h} href={txLink(net, h)} target="_blank" rel="noreferrer">
                  Transaction {i + 1} ↗
                </a>
              ))}
            </span>
          );
        break;
      }
    }

  return (
    <div className={s.dock} data-rail={rail || undefined} data-state={status.phase} role="region" aria-label="Free it" aria-live="polite">
      <div className={s.text}>
        <b>{title}</b>
        <span>{sub}</span>
        {second}
      </div>
      {segs.length > 1 && (
        <ol className={s.segs} aria-label={plural(segs.length, "signature")}>
          {segs.map((g, i) => (
            <li key={i} data-seg={g} />
          ))}
        </ol>
      )}
      {action}
    </div>
  );
}
