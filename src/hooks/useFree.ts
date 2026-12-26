import { useState } from "react";
import { loadAccount } from "../engine/account.ts";
import { batches, transactions } from "../engine/build.ts";
import type { Item } from "../engine/classify.ts";
import type { Network } from "../engine/network.ts";
import { feePerOp, sequenceOf, submit } from "../engine/submit.ts";
import type { AccountState } from "../engine/types.ts";
import { type Signer, connectWallet, connectedSigner, testSigner } from "../lib/wallet.ts";

export type FreeStatus =
  | { phase: "idle" }
  | { phase: "connecting" }
  | { phase: "mismatch"; wallet: string }
  | { phase: "ready"; signer: Signer }
  | { phase: "working"; signer: Signer; step: number; total: number; sending: boolean; hashes: string[] }
  | { phase: "done"; hashes: string[]; after: AccountState }
  | { phase: "failed"; signer: Signer; message: string; hashes: string[]; total: number };

const declined = (e: unknown) => /reject|declin|denied|cancel|closed/i.test(String((e as Error)?.message ?? e));

export function useFree(net: Network, address: string) {
  const [status, setStatus] = useState<FreeStatus>(() => {
    const signer = testSigner(net, address) ?? connectedSigner(net, address);
    return signer ? { phase: "ready", signer } : { phase: "idle" };
  });

  async function connect() {
    setStatus({ phase: "connecting" });
    try {
      const signer = await connectWallet(net);
      setStatus(signer.address === address ? { phase: "ready", signer } : { phase: "mismatch", wallet: signer.address });
    } catch {
      // Closing the wallet picker lands here too; either way the user can simply try again.
      setStatus({ phase: "idle" });
    }
  }

  async function free(signer: Signer, items: Item[]) {
    const list = batches(items, address);
    const hashes: string[] = [];
    try {
      const [sequence, fee] = await Promise.all([sequenceOf(net, address), feePerOp(net)]);
      for (let i = 0; i < list.length; i++) {
        setStatus({ phase: "working", signer, step: i + 1, total: list.length, sending: false, hashes: [...hashes] });
        // Built one at a time, so a slow signature can't expire the ones after it.
        const [tx] = transactions([list[i]], { address, sequence: (BigInt(sequence) + BigInt(i)).toString() }, net, fee);
        const signed = await signer.sign(tx.toXDR());
        setStatus({ phase: "working", signer, step: i + 1, total: list.length, sending: true, hashes: [...hashes] });
        hashes.push(await submit(net, signed));
      }
      const { state } = await loadAccount(net, address);
      setStatus({ phase: "done", hashes, after: state });
    } catch (e) {
      console.error(e);
      const message = declined(e)
        ? "You declined in your wallet. Nothing after that was sent."
        : e instanceof Error && e.message
          ? e.message
          : "Something went wrong while sending.";
      setStatus({ phase: "failed", signer, message, hashes, total: list.length });
    }
  }

  return { status, connect, free, reset: () => setStatus({ phase: "idle" }) };
}

export const txLink = (net: Network, hash: string) =>
  `https://stellar.expert/explorer/${net.name === "mainnet" ? "public" : "testnet"}/tx/${hash}`;
