import { Networks } from "@stellar/stellar-sdk";

export type NetworkName = "mainnet" | "testnet";

export interface Network {
  name: NetworkName;
  horizon: string;
  passphrase: string;
}

export const NETWORKS: Record<NetworkName, Network> = {
  mainnet: { name: "mainnet", horizon: "https://horizon.stellar.org", passphrase: Networks.PUBLIC },
  testnet: { name: "testnet", horizon: "https://horizon-testnet.stellar.org", passphrase: Networks.TESTNET },
};
