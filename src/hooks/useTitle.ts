import { useEffect } from "react";

export const SITE_TITLE = "Molt: free the XLM your Stellar account can't spend";

export function useTitle(page?: string) {
  useEffect(() => {
    document.title = page ? `${page} · Molt` : SITE_TITLE;
  }, [page]);
}
