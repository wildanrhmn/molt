<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/mark-dark.svg" />
    <img src="public/favicon.svg" width="72" height="72" alt="Molt" />
  </picture>
</p>

<h1 align="center">Molt</h1>

<p align="center"><b>Get back the XLM your Stellar account can't spend.</b></p>

<p align="center">
  Every token, order and data entry on a Stellar account locks 0.5 XLM, the scam tokens nobody asked for included.<br/>
  Molt finds the dead weight and frees that XLM in as few signatures as it takes, <b>up to 100 changes in each</b>.
</p>

<p align="center">
  <code>0</code> servers · <code>0</code> keys held · <code>0%</code> cut · <code>17,938</code> scam issuers checked · proven on testnet
</p>

<p align="center">
  <a href="https://molt-xlm.vercel.app">Live app</a> ·
  <a href="https://molt-xlm.vercel.app/demo">Try it on a test account</a> ·
  <a href="https://youtu.be/i8v6HQnaNws">Demo video</a> ·
  <a href="docs/testnet-runs.md">Testnet run log</a> ·
  <a href="docs/numbers.md">The numbers</a> ·
  <a href="#how-to-run">How to run</a>
</p>

---

Animals molt to shed what they've outgrown. Stellar accounts never do. Airdropped scam tokens,
tokens whose issuer left, empty token lines and forgotten orders each hold 0.5 XLM of the owner's
balance, and wallets clean them up one at a time if they offer it at all. On mainnet that comes to
about **8.9M XLM sitting under scam tokens alone**, and **72%** of everyday accounts have XLM to free
([how these were measured](docs/numbers.md)).

| | What's stuck | What Molt does |
| --- | --- | --- |
| **Scam tokens** | 0.5 XLM each, often with a balance, so they can't just be removed | sends the balance back to the issuer, which destroys it, then removes the line |
| **Dead tokens** | issuer gone, or nobody buys them | the same, even when the issuer has closed their account |
| **Tokens worth something** | someone buys them for 0.01 XLM or more | offered for sale to XLM at the best path price. Off by default |
| **Orders, data entries** | 0.5 XLM each | cancelled or removed if you switch them on |
| **Payments sent to you** | waiting to be claimed, most of them scams | claims the real ones, skips the scam ones |
| **Payments you sent** | unclaimed, with your reserve behind them | takes them back once they're yours to take |

It also has a library for wallets that pay to open their users' accounts. Their XLM is locked for
as long as the account exists, and only the user can close it. The library makes those accounts
reclaimable ([below](#for-wallets-reclaim)).

## Who it's for

- **Anyone holding a Stellar account.** Scam airdrops land without asking, and most people never
  notice the XLM they lock. Molt is free: paste an address to see what's stuck, sign to get it back.
- **Wallets.** The engine is plain TypeScript with no backend, so a wallet can offer the same
  cleanup in its own app. `batches(…, fee)` adds a fee payment to each transaction if it wants
  to charge for it.
- **Wallets that open accounts for their users.** The reclaim library gets back the reserve they
  paid once an account goes quiet.

## What's new here

- **Tokens with a balance get removed too.** Stellar refuses to remove a token line that still
  holds a balance, and scam airdrops usually come with one. Molt pays the balance back to the
  issuer, which destroys it, then removes the line, in the same transaction.
- **Every entry gets a verdict before anything is signed:** scam, dead, worth selling, or kept.
  Nothing with market value is destroyed.
- **One signature covers up to 100 changes,** instead of one per token.
- **Reclaim needs no contract.** A pre-authorised transaction signer, renewed inside the user's
  own transactions, lets a wallet close a quiet empty account it paid for.

## How it works

Molt runs in the browser. It reads the account from Horizon, sorts every entry, builds the
transactions and hands them to your wallet one at a time.

```mermaid
sequenceDiagram
  autonumber
  participant U as You
  participant M as Molt (your browser)
  participant H as Horizon
  participant W as Your wallet
  U->>M: paste an address
  M->>H: account, offers, claimable balances, issuers, path prices
  M-->>U: a verdict for every entry, XLM each one frees
  U->>M: Free it
  loop each batch of up to 100 operations
    M->>W: unsigned transaction
    W-->>M: signed
    M->>H: submit
  end
  M-->>U: XLM freed, with every transaction hash
```

**Every entry gets a verdict.**

- **Scam token:** its issuer is one of 17,938 accounts the
  [Stellar Expert directory](https://stellar.expert/directory) tags malicious or unsafe.
- **Has buyers:** a path payment to XLM exists for the whole balance, worth more than 0.01 XLM.
- **Nobody buys it, or its issuer closed their account:** neither of the above applies.

Tokens worth something are never destroyed. They're offered for sale, switched off, with a minimum
2% under the quote.

**Batches are packed to the limit.** A transaction holds 100 operations. Molt keeps each token's
order cancellations, burn and removal in the same transaction, and puts sales in transactions of
their own, so a price move can't sink the rest. A real account with 995 tokens needs 19
signatures, not 995.

**Fees follow the network.** The fee per operation is read from Horizon's fee stats (p70), within
bounds. Each transaction is built only once the one before it has gone through, so a slow
signature can't expire the ones after it.

## For wallets: reclaim

A wallet that opens an account for a user pays its reserve: 1 XLM for the account and 0.5 for its
USDC line. When the user leaves, that XLM is stuck, because only the user's key can close the
account. About **2.08M XLM** already sits behind a million empty sponsored accounts
([est.](docs/numbers.md)).

[`src/reclaim/reclaim.ts`](src/reclaim/reclaim.ts) makes new accounts reclaimable with one
signature from the user. It needs no contract and no extra key:

```mermaid
sequenceDiagram
  autonumber
  participant U as User
  participant W as Wallet (sponsor)
  participant N as Stellar
  W->>N: open the account, sponsor its reserves
  W->>U: prepare(): "remove empty lines, close into the wallet, valid after a year"
  U->>N: armOps(): add that transaction's hash as a signer
  Note over U,N: any transaction from the user voids it,<br/>so the wallet adds renewOps() to each one
  W->>N: a quiet year later: check(), then the reclaim, fee paid by the wallet
  N-->>W: account closed, reserves back
```

- **One exact transaction.** The approval is a pre-authorised transaction signer. It can authorise
  that one transaction and nothing else.
- **Void when the user is active.** It runs only at the account's sequence number, so any user
  transaction voids it. `renewOps` replaces it inside the user's own transaction. The stale signer is
  removed, so no extra XLM gets locked.
- **Empty accounts only.** A token balance makes the reclaim fail on the network. `check()` says
  so first, along with the other reasons to hold off.
- **Send only after `check()` passes.** A reclaim the network refuses still uses up the approval,
  so the account can't be reclaimed later.

This can't recover the 2.08M XLM already stuck: those users' keys are needed. It stops more from
piling up.

## Proven on testnet

The first row was signed in a real browser wallet through the app's own scan page, as in the
[demo video](https://youtu.be/i8v6HQnaNws). The rest come from two scripts anyone can rerun. Their
logs and every hash are in [docs/testnet-runs.md](docs/testnet-runs.md).

| Run | What it proves | Transaction |
| --- | --- | --- |
| Real wallet, through the app, 11 ops | order cancelled, three tokens burned and removed, an empty line removed, a payment you sent taken back, a 25 USDX payment claimed after adding its line | [`13a95aa7…79d3`](https://stellar.expert/explorer/testnet/tx/13a95aa71d1a0ef8e12dedf87d43330383ca12ee98f1d997a121887ea0e179d3) |
| Cleanup, 15 ops | scam token burned, token burned after its issuer closed their account, unsellable token burned, empty lines removed, orders cancelled, data removed, payment claimed, unclaimed send taken back | [`8aa5464b…1fe3`](https://stellar.expert/explorer/testnet/tx/8aa5464b68c1aec62c3cbe9ecd6fd826da9cbbed7273c31ece0a4c4933f11fe3) |
| Cleanup, the sale | token sold to XLM in its own transaction, line removed; reserve down 5 XLM overall | [`a37e2922…bb51`](https://stellar.expert/explorer/testnet/tx/a37e2922620ca7bc57c511624b97adc6bbe00c68091ef36421910394beeabb51) |
| Reclaim approved | user adds the signer, sponsor pays its reserve | [`e32b239e…9724`](https://stellar.expert/explorer/testnet/tx/e32b239e502e1e4c13d319acf450870af8308866f27fcf20520a2a2c0d229724) |
| Approval renewed | inside the user's own transaction, no extra XLM locked | [`70c40fcf…4540`](https://stellar.expert/explorer/testnet/tx/70c40fcf6a4fbe8fb932ea1012b676861206f327d7e8cda76f96c7a7a0044540) |
| Dormant account reclaimed | closed into the sponsor, 2 XLM back | [`86fc3b8a…65ce`](https://stellar.expert/explorer/testnet/tx/86fc3b8a42beaf4202e7cd2678c35b94e92130d8e1f6c13770ea0be6f09665ce) |
| Renewed account reclaimed | renewal works end to end | [`0207fb06…8ce7`](https://stellar.expert/explorer/testnet/tx/0207fb06a1f3b72286b52fa664658b181b2572d4189464210d85ee660d8f8ce7) |

The same runs also check what the network refuses: a reclaim sent too early (`tx_too_early`), one
from an account the user used without renewing (`tx_bad_seq`), and one from an account holding a
token (`op_invalid_limit`).

## What's real, and what isn't yet

- **Mainnet scanning is real.** Paste any mainnet address and the scan, verdicts, prices and
  signature count are live. The landing page's sample account is a real mainnet account scanned
  that way.
- **A mainnet cleanup hasn't been run yet.** Every transaction so far is on testnet. The operations
  and the code path are the same.
- **The testnet scam list is a stand-in.** The directory only covers mainnet. The cleanup script
  marks its own fake scam issuer as flagged. In the in-app demo, that token shows up as worthless,
  and worthless tokens are burned too.
- **The test script charges a fee, the app doesn't.** The engine can add a fee payment to each batch
  for wallets that build on it (`batches(…, fee)`). The cleanup script turns it on at 10% to test
  it. The app passes no fee.
- **The scam list is a snapshot.** It's dated in [`public/flagged.txt`](public/flagged.txt) and refreshed
  with `npm run flagged`.
- **Orders and claimable balances are read up to 2,000 each.** Past that, the scan says so and works
  on the first 2,000. Free those and scan again for the rest. Tokens have no such limit.

## Where to look in the code

| What | Where |
| --- | --- |
| Every entry's verdict | [`classify.ts#L89`](src/engine/classify.ts#L89), `classify`, with `judge` at [`#L188-L199`](src/engine/classify.ts#L188-L199) |
| Tokens worth something are sold, never burned | [`classify.ts#L124-L140`](src/engine/classify.ts#L124-L140) |
| Burn: pay the issuer, then drop the line | [`build.ts#L31-L41`](src/engine/build.ts#L31-L41) |
| Packing up to 100 operations per signature | [`build.ts#L85-L116`](src/engine/build.ts#L85-L116), `batches` |
| Fee from network stats | [`submit.ts#L4-L10`](src/engine/submit.ts#L4-L10), `feePerOp` |
| Network errors, said plainly | [`submit.ts#L21-L35`](src/engine/submit.ts#L21-L35), `explain` |
| Who can claim a balance, and when | [`predicate.ts`](src/engine/predicate.ts) |
| Path prices and issuer checks | [`market.ts`](src/engine/market.ts) |
| Wallet reclaim | [`reclaim.ts`](src/reclaim/reclaim.ts): `prepare`, `armOps`, `renewOps`, `check`, `bumped` |

## Architecture

A static React app with no backend. Everything comes from Horizon, and signing goes through
Stellar Wallets Kit.

```mermaid
flowchart TB
  user([Any Stellar wallet])

  subgraph app ["Molt · your browser"]
    ui["pages/<br/>landing · scan · demo"] --> eng["engine/<br/>account · classify · build · submit"]
    rec["reclaim/<br/>for wallets"]
  end

  subgraph net ["Stellar"]
    hz["Horizon<br/>accounts · paths · fee stats"]
  end

  list[("public/flagged.txt<br/>Stellar Expert directory")]

  eng <--> hz
  list --> eng
  ui <--> user
  rec <--> hz
```

## How to run

Node 22.18 or newer. Nothing else: no keys, no environment variables, no backend.

It's also live at [molt-xlm.vercel.app](https://molt-xlm.vercel.app). To run it yourself:

```bash
npm ci
npm run dev            # then open http://localhost:5173/demo
```

`/demo` is the whole flow with no wallet needed: it builds a cluttered testnet account and frees
its XLM. The home page scans any mainnet address.

- **Scan an account:** open `/scan/<address>`. Add `?net=testnet` for a testnet account.
- **Free XLM without a wallet:** open `/demo`. It builds a cluttered testnet account with Friendbot and
  signs with a key that stays in that browser tab.

Checks:

```bash
npm test               # 34 unit tests: verdicts, batching, paging, predicates, reclaim
npm run lint
npm run build
npm run e2e:testnet    # builds a cluttered testnet account and cleans it (about 1 min)
npm run e2e:reclaim    # sponsor, approve, renew, reclaim on testnet (about 1.5 min)
npm run flagged        # refresh the scam list from the Stellar Expert directory
```

## Layout

| | |
| --- | --- |
| `src/engine/` | reading an account, verdicts, batching, submitting |
| `src/reclaim/` | the wallet reclaim library |
| `src/pages/`, `src/components/` | the scan, the review, signing, the receipt |
| `src/landing/` | the landing page |
| `scripts/` | testnet runs and the scam-list refresh |
| `docs/` | the testnet run log and how the numbers were measured |

## Licence

MIT. See [LICENSE](LICENSE).

---

<p align="center">
  <sub>Built for Stellar Hacks: Full Orbit with the Stellar SDK and Stellar Wallets Kit.</sub><br/>
  <sub><b>Shed the dead weight.</b></sub>
</p>
