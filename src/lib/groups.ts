import type { Group } from "../engine/classify.ts";

export const GROUPS: { id: Group; title: string; note: string; unit: string }[] = [
  { id: "junk", unit: "token", title: "Scam and dead tokens", note: "Worth nothing. Sending them back to their issuer destroys them." },
  { id: "empty", unit: "token", title: "Empty holdings", note: "Nothing in them. Removing one only stops new payments of that token." },
  { id: "expired", unit: "payment", title: "Yours to take back", note: "Payments you sent that nobody claimed." },
  { id: "waiting", unit: "payment", title: "Waiting for you", note: "Payments sent to you that you haven't claimed." },
  { id: "valued", unit: "token", title: "Worth selling", note: "These have buyers. Left alone unless you choose to sell." },
  { id: "orders", unit: "order", title: "Open orders", note: "Each open order on the exchange holds 0.5 XLM." },
  { id: "data", unit: "note", title: "Stored notes", note: "Text saved on the account. Some apps read these." },
];
