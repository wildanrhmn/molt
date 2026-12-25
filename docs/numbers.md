# The numbers

Every figure on the landing page, and where it comes from. All of them were read from mainnet
on 25 December 2026 (around ledger 66,183,200), using Horizon and the Stellar Expert directory. Estimates are
marked **(est.)**.

| Figure | Value | How |
| --- | --- | --- |
| XLM locked by scam-token lines | **8.9M XLM (est.)**, 95% CI 7.3M–11.0M | 17.9M trustlines to assets of directory-flagged issuers. Counted on a random 2,000 of the 17,823 issuers tagged malicious, through Horizon `/assets?asset_issuer=`, then scaled up |
| Everyday accounts holding a scam token | **46%** (45.5%) | Uniform random sample of 600 of the 192,152 accounts with an AQUA trustline, a group of older retail accounts |
| Everyday accounts with XLM to free | **72%** | Same sample: share that could free at least 1 XLM |
| Payments waiting to be claimed that are scams | **75%** (74.6%) | All ~3.2M claimable balances walked in ledger slices; share whose asset comes from a flagged issuer |
| Wallet XLM behind empty sponsored accounts | **2.08M XLM (est.)**, CI 1.92M–2.25M | Random 1,000 of the 2.65M USDC-trustline accounts. 37.6% are sponsored, hold no USDC and under 0.01 XLM, and haven't changed in over a year. That is about 996k accounts, 2 reserves or more each |
| Accounts on the network | 11,352,845 | Stellar Expert asset stats for XLM |

The sample account on the landing page is
[`GDZZHU…V2C6`](https://stellar.expert/explorer/public/account/GDZZHU2UGUP3WZTJKDC2VW6ZZWKHURMMP4JUZFLOSJRUOXQAJ6D6V2C6).
It was scanned by Molt's engine on 25 December 2026. It held 68.52 XLM, of which 0.52 was
spendable, and 131 of its 134 entries can go. That frees 65.50 XLM in 3 signatures and 261
operations.

## Limits

- Horizon can't list all accounts without a filter, and history before November 2025 is gone. So
  the account figures come from uniform random samples inside a group (AQUA or USDC holders), not
  from the whole network.
- Account `last_modified_ledger` doesn't show dormancy, because spam dust touches accounts all the
  time. The dormancy test uses the account's and its trustline's own changes, which is conservative.
- "Scam" means the issuer is tagged malicious or unsafe in the public Stellar Expert directory, as
  of the date in [`public/flagged.txt`](../public/flagged.txt). Run `npm run flagged` to refresh it.
