/** Parses public/flagged.txt: a dated header line, then one account per line. */
export function parseFlagged(text: string) {
  const lines = text.split("\n");
  const asOf = lines[0].startsWith("#") ? lines[0].slice(2, 12) : "";
  return { asOf, accounts: new Set(lines.filter((l) => l.startsWith("G"))) };
}

let cached: Promise<ReturnType<typeof parseFlagged>> | null = null;

export function loadFlagged(url = "/flagged.txt") {
  cached ??= fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error(`Couldn't load the scam list (${r.status})`);
      return r.text();
    })
    .then(parseFlagged)
    .catch((e) => {
      cached = null;
      throw e;
    });
  return cached;
}
