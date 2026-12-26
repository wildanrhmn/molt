import { useLocation, useSearchParams } from "react-router-dom";

/** Where this page is on the other network. */
export function useNetLink() {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  return (name: "mainnet" | "testnet") => {
    const next = new URLSearchParams(params);
    if (name === "testnet") next.set("net", "testnet");
    else next.delete("net");
    return { pathname, search: next.toString() };
  };
}
