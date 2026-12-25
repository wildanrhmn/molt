import { useSearchParams } from "react-router-dom";
import { NETWORKS } from "../engine/network.ts";

/** Mainnet unless the page carries ?net=testnet. */
export function useNet() {
  const [params] = useSearchParams();
  return params.get("net") === "testnet" ? NETWORKS.testnet : NETWORKS.mainnet;
}
