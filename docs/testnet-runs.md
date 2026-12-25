# Testnet runs

Both scripts build their own accounts with Friendbot, so anyone can rerun them. Every hash below
links to the transaction on testnet. These runs are from 25 December 2026 (UTC).

## Cleanup: `npm run e2e:testnet`

The script builds a cluttered account with [`buildDemo`](../src/engine/demo.ts). It holds a scam token, a token
whose issuer has closed their account, a token nobody buys, an empty token line, a token with
buyers, an open order, a data entry, a payment waiting to be claimed and two payments the account
sent. It then scans, sorts, signs and submits with the same engine the app uses.

The real scam list doesn't cover testnet, so the script tells the engine to treat its stand-in
scam issuer as flagged. It also switches every item on and charges the engine's optional 10% fee,
so that every kind of operation runs at least once. The app charges no fee.

Account `GDDB4LF4JYO2P5OIH2X7ZKN7YQ2SNWDTPGF3PNWXEJYEHNPQZPBV5JDC`:

```
before: 9 subentries, 3 sponsoring, min 7.0000000 XLM
  [x] junk    AIRDROP        1.0000000  Flagged as a scam issuer
  [x] junk    GHOST          0.5000000  Its issuer closed their account
  [x] junk    NOBID          0.5000000  Nobody buys it
  [x] empty   EMPTY          0.5000000  Empty, and nothing trades it
  [ ] empty   KEEP           1.0000000  Empty. It still trades, so keep it if you expect more
  [x] expired XLM            1.0000000  You sent it, nobody claimed it, and it's yours to take back
  [x] waiting USDX          -0.5000000  Sent to you. Claiming adds it to your account
  [ ] valued  GOLD           0.5000000  Has buyers. Sell it to XLM and drop it
  [ ] data    config         0.5000000  A note stored on your account. Some apps read these
  held  1 sent payment: You sent it and it hasn't been claimed yet
2 transactions: 15 ops, 3 ops
after: 1 subentries, 1 sponsoring, min 2.0000000 XLM
✓ only the claimed USDX trustline is left
✓ 25 USDX claimed
✓ orders cancelled and data removed
✓ expired send taken back, pending one left alone
✓ reserve down 5.0000000 XLM
✓ spendable balance up 6.4998200 XLM (incl. sale and taken-back send, after the 10% fee)
```

| Transaction | Ops | Hash |
| --- | --- | --- |
| Cancel orders, burn AIRDROP, GHOST and NOBID, remove EMPTY and KEEP, unset `config`, take back the expired send, claim USDX, fee | 15 | [`8aa5464b…1fe3`](https://stellar.expert/explorer/testnet/tx/8aa5464b68c1aec62c3cbe9ecd6fd826da9cbbed7273c31ece0a4c4933f11fe3) |
| Sell GOLD to XLM, remove its line, fee. Sales go in their own transaction | 3 | [`a37e2922…bb51`](https://stellar.expert/explorer/testnet/tx/a37e2922620ca7bc57c511624b97adc6bbe00c68091ef36421910394beeabb51) |

GHOST's issuer merged its account away before the cleanup. The burn still went through: paying a
token to its issuer destroys it even when the issuer account no longer exists.

## Wallet reclaim: `npm run e2e:reclaim`

A sponsor opens four accounts with no XLM of their own, each with a USDX line. Each account
approves a reclaim that becomes valid 40 seconds later. Then:

- one stays dormant;
- one sends a transaction without renewing its approval;
- one sends a transaction with the approval renewed inside it;
- one receives a USDX balance.

Sponsor `GDQEPTAHPQYQMMU2EWEJCC65BOY6HAO7I563W7OJREOHRZ2GMWG7UFO4`:

```
✓ sponsor carries 16 reserves (4 accounts × 2, 4 token lines, 4 approvals): 16
✓ too early is refused: {"transaction":"tx_fee_bump_inner_failed","inner_transaction":"tx_too_early"}
✓ renewing swaps the approval without locking more XLM
✓ dormant account passes the check
✓ dormant account reclaimed
✓ dormant account is closed
✓ sponsor's locked reserves drop by 4 (2 XLM back): 16 → 12
✓ renewed account passes the check
✓ renewed account reclaimed
✓ renewed account is closed
✓ sponsor's locked reserves: 16 → 8
✓ active account: "The account has been used since, so the reclaim no longer applies."
✓ forced anyway, the network refuses it: {"inner_transaction":"tx_bad_seq"}
✓ account holding USDX: "The account still holds a token balance."
✓ forced anyway, the network refuses it: {"operations":["op_invalid_limit","op_has_sub_entries"]}
✓ both are still open
```

| Step | Hash |
| --- | --- |
| An account approves its reclaim (sponsor pays the signer's reserve) | [`e32b239e…9724`](https://stellar.expert/explorer/testnet/tx/e32b239e502e1e4c13d319acf450870af8308866f27fcf20520a2a2c0d229724) |
| A user transaction that renews the approval inside it | [`70c40fcf…4540`](https://stellar.expert/explorer/testnet/tx/70c40fcf6a4fbe8fb932ea1012b676861206f327d7e8cda76f96c7a7a0044540) |
| A user transaction with no renewal, which voids its approval | [`952b8ecc…bfef`](https://stellar.expert/explorer/testnet/tx/952b8eccab1687472e82152a11459fbf6ace494dc4709f4108ef4a5ebc6bfbef) |
| Dormant account reclaimed: token line removed, account closed into the sponsor | [`86fc3b8a…65ce`](https://stellar.expert/explorer/testnet/tx/86fc3b8a42beaf4202e7cd2678c35b94e92130d8e1f6c13770ea0be6f09665ce) |
| Renewed account reclaimed | [`0207fb06…8ce7`](https://stellar.expert/explorer/testnet/tx/0207fb06a1f3b72286b52fa664658b181b2572d4189464210d85ee660d8f8ce7) |

Testnet is reset from time to time. If these links stop resolving, run the scripts again: each
run prints fresh hashes.
