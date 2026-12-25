import { useNavigate, useSearchParams } from "react-router-dom";
import type { Item } from "../engine/classify.ts";
import type { FreeStatus } from "../hooks/useFree.ts";
import { amount, plural, shortAddress, xlm } from "../lib/format.ts";
import type { Totals } from "../lib/tally.ts";
import type { Signer } from "../lib/wallet.ts";
import { Pill } from "../ui/Pill.tsx";
import s from "./Dock.module.css";

interface Props {
  totals: Totals;
  signatures: number;
  /** Tokens still being checked; nothing can be signed until they're done. */
  pending: number;
  status: FreeStatus;
  onConnect: () => void;
  onFree: (signer: Signer, items: Item[]) => void;
  onRescan: () => void;
}

export function Dock({ totals: t, signatures, pending, status, onConnect, onFree, onRescan }: Props) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const none = t.chosen.length === 0;
  const extras = [
    t.gains > 0n && `+${xlm(t.gains)} XLM from sales and claims`,
    ...t.tokens.map((k) => `+${amount(k.amount)} ${k.code}`),
    signatures > 0 && plural(signatures, "signature"),
  ].filter(Boolean);
  const headline = t.frees > 0n ? `Free ${xlm(t.frees)} XLM` : none ? "Nothing chosen" : plural(t.chosen.length, "item");

  let title = headline;
  let sub = extras.join(" · ");
  let action = (
    <Pill disabled={none} onClick={onConnect}>
      Connect wallet to free it
    </Pill>
  );

  if (pending > 0 && (status.phase === "idle" || status.phase === "ready")) {
    title = `${headline} so far`;
    action = <Pill busy>Checking {pending}</Pill>;
  } else switch (status.phase) {
    case "connecting":
      action = <Pill busy>Connecting</Pill>;
      break;
    case "mismatch":
      title = `This wallet is ${shortAddress(status.wallet)}`;
      sub = "Connect the account you scanned, or scan this one.";
      action = (
        <Pill onClick={() => navigate({ pathname: `/scan/${status.wallet}`, search: params.toString() })}>Scan this wallet</Pill>
      );
      break;
    case "ready":
      sub = [status.signer.kind === "test" ? "Signs with this test account's key" : `Signs with ${shortAddress(status.signer.address)}`, ...extras].join(" · ");
      action = (
        <Pill disabled={none} onClick={() => onFree(status.signer, t.chosen)}>
          {status.signer.kind === "test" ? "Free it" : signatures > 1 ? `Sign ${signatures} transactions` : "Sign and free"}
        </Pill>
      );
      break;
    case "working":
      title = `${status.sending ? "Sending" : "Signing"} ${status.step} of ${status.total}`;
      sub = status.sending || status.signer.kind === "test" ? "Waiting for the network" : "Approve it in your wallet";
      action = <Pill busy>Working</Pill>;
      break;
    case "failed":
      title = status.hashes.length ? `${status.hashes.length} of ${status.total} went through` : "Nothing was sent";
      sub = status.message;
      action = <Pill onClick={onRescan}>Scan again</Pill>;
      break;
  }

  return (
    <div className={s.dock} data-state={status.phase}>
      <div className={s.text}>
        <b>{title}</b>
        <span>{sub}</span>
      </div>
      {action}
    </div>
  );
}
