import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk";
import { StellarWalletsKit } from "@creit.tech/stellar-wallets-kit/sdk";
import { defaultModules } from "@creit.tech/stellar-wallets-kit/modules/utils";
import { Networks } from "@creit.tech/stellar-wallets-kit/types";
import type { Network } from "../engine/network.ts";

export interface Signer {
  kind: "wallet" | "test";
  address: string;
  sign: (xdr: string) => Promise<string>;
}

let kitReady = false;

export async function connectWallet(net: Network): Promise<Signer> {
  const network = net.name === "mainnet" ? Networks.PUBLIC : Networks.TESTNET;
  if (!kitReady) {
    StellarWalletsKit.init({ modules: defaultModules(), network });
    kitReady = true;
  } else {
    StellarWalletsKit.setNetwork(network);
  }
  const { address } = await StellarWalletsKit.authModal();
  return {
    kind: "wallet",
    address,
    sign: async (xdr) => (await StellarWalletsKit.signTransaction(xdr, { networkPassphrase: net.passphrase, address })).signedTxXdr,
  };
}

const TEST_KEYS = "molt:test-keys";

/** Testnet demo accounts keep their key in this tab only, so the demo can sign without a wallet. */
export function rememberTestKey(secret: string) {
  const keys = JSON.parse(sessionStorage.getItem(TEST_KEYS) ?? "{}") as Record<string, string>;
  keys[Keypair.fromSecret(secret).publicKey()] = secret;
  sessionStorage.setItem(TEST_KEYS, JSON.stringify(keys));
}

export function testSigner(net: Network, address: string): Signer | null {
  if (net.name !== "testnet") return null;
  const secret = (JSON.parse(sessionStorage.getItem(TEST_KEYS) ?? "{}") as Record<string, string>)[address];
  if (!secret) return null;
  const kp = Keypair.fromSecret(secret);
  return {
    kind: "test",
    address,
    sign: async (xdr) => {
      const tx = TransactionBuilder.fromXDR(xdr, net.passphrase);
      tx.sign(kp);
      return tx.toXDR();
    },
  };
}
