// Snapshot of accounts Stellar Expert's directory tags malicious or unsafe, for the scanner's
// scam check. Run again to refresh: npm run flagged
import { writeFileSync } from "node:fs";

const API = "https://api.stellar.expert";
const found = new Set<string>();

for (const tag of ["malicious", "unsafe"]) {
  let next: string | undefined = `/explorer/directory?tag[]=${tag}&limit=200&order=asc`;
  while (next) {
    const res = await fetch(API + next);
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 5000));
      continue;
    }
    if (!res.ok) throw new Error(`directory ${res.status}`);
    const page = (await res.json()) as {
      _embedded: { records: { address: string }[] };
      _links: { next?: { href: string } };
    };
    const records = page._embedded.records;
    for (const r of records) if (r.address.startsWith("G")) found.add(r.address);
    next = records.length === 200 ? page._links.next?.href : undefined;
    await new Promise((r) => setTimeout(r, 250));
  }
}

const day = new Date().toISOString().slice(0, 10);
writeFileSync("public/flagged.txt", `# ${day} stellar.expert directory, tags malicious|unsafe\n${[...found].sort().join("\n")}\n`);
console.log(`${found.size} flagged accounts, ${day}`);
