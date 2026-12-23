# Decisions

## Shape
- `backend/` is a Laravel 12 API under `/api/v1`; `frontend/` is a React 18 + TypeScript SPA. The build goes to `backend/public/app`
  and Laravel serves it, so there is one origin and cookie sign-in (Sanctum) needs no CORS.
- Controllers are thin. Accounting lives in `App\Domain\Ledger`; `Ledger` is the only class that writes operations and movements.
- Money is `DECIMAL(15,2)`, `BigDecimal` in PHP and a string in JSON. The browser formats strings and never calculates with floats.
- All Arabic text is in `backend/lang/ar` and `frontend/src/i18n/ar.ts`.
- MariaDB 10.11 in CI, like the server. PHP 8.3.

## Schema
| Table | Holds |
|---|---|
| `accounts` | anything with a balance; `kind` decides how it behaves, `system_key` names the built-in ones |
| `operations` | one user action: client UUID, type, date, description, category, person, note, version, and `payload` (what was entered) |
| `movements` | signed amounts, one per affected account, in the account's currency |
| `effects` | what counts as income or spending, in EGP, personal or household. Monthly totals and reports read only this |
| `months` | start dates; an operation belongs to the latest one on or before its date |
| `gold_lots`, `gold_pieces`, `gold_sales` | gold, with cost split by fine weight |
| `people`, `categories`, `prices`, `settings` | look-ups |

- `effects` is not in the original outline. One operation can move money and also count partly as spending (a transfer with a fee, my
  contribution to the household), which a flag on the operation could not express.
- Editing removes an operation's rows and builds them again from the new input. Deleting removes them and keeps the operation
  (soft delete) with its input, so undo can rebuild it. A balance is therefore always a plain `SUM(movements)`.
- Every save locks all accounts. There is one user and a few dozen accounts, so saves simply queue.

## Accounting choices
- A transfer is "from minus, to plus". `TransferRules` names it from the two sides, asks when it is ambiguous (household: loan or
  contribution) and refuses pairs that make no sense.
- A household item paid from a personal wallet is a loan to the fund: my wallet goes down, the fund owes me, the household spent it.
- A debt someone lets me off is income, the mirror of a loan I write off.
- Dollar income and spending count in EGP at the rate of that day, which is stored. Later prices do not change old months.
- An adjustment stores the difference found at the time. Editing it later does not measure again.
- Going below zero is refused with 409 `negative_balance` until the request is repeated with consent. An edit of an outdated copy is
  409 `stale`.
- Net worth names any missing price instead of counting that asset as zero in silence.

## Daily entry
- The server writes the sentence shown before a transfer (`Explain`), from the same rules that save it, so the two cannot disagree.
- A category given to a description once is suggested from then on, even if a later entry was saved without one.
- Description, category and person are matched after folding Arabic letters (hamza, taa marbuta, yaa) in search and suggestions.
- An account can be archived only at zero balance. Built-in household accounts and automatic categories can only be renamed.
- The dollar rate is typed in settings until automatic prices arrive in sprint 5.

## Months and the household
- The month's label follows its start date; a payday after the 15th names the following month. The payday reminder uses the same rule.
- Until the next month starts, the last week stretches to today, because a late payday leaves those days in the old month.
- A short week's default share is rounded to whole pounds: it is cash.
- A week counts as started once money moves from the household drawer to the week's wallet during it, from any screen.
- "Left this week" is what the week's wallet holds, so a leftover carried over is on top of the new budget.
- My contribution is recognised from my transfers to the household, wherever they were entered. Expected contributions use today's
  list and amounts, also when looking at an old month.
- The weekly budget has no built-in default (this repository is public); the household screen asks for it.
- Payday is several operations saved in one transaction, with UUIDs derived from the form's, so sending it twice changes nothing.

## Opening balances and wealth
- Each account has at most one opening balance, all on the same day. The day is settled with the first balance saved; changing it in
  the setup moves them all.
- Nothing is recorded for the project until the setup is finished, so that profit is never worked out on half the balances.
- The opening stake earns from its own day; later deposits after two months. Withdrawals come out of the newest deposit first.
- Profit is recorded for each 1st of the month since the opening, once. Missed months are made up; a deleted one stays deleted.
- Profit pays only what is due and unpaid of the jam'iya's instalments. Any shortfall is shown as a reminder, never taken from a wallet.
- A jam'iya's opening is the instalments paid, less the payout if it was already received; below zero it is a debt.
- The jam'iya's payout is not income: it is a transfer out of its account.
- Gold is valued at the 24k price by purity. A 21k shop price is converted when it is entered.
- Land counts at my share of its latest valuation. It has no movements.
- The profit rate has no default in the code (this repository is public).

## Security
- Sign-in is limited to 5 failures per address in 15 minutes. There is no limit across addresses: it would let a stranger lock the
  owner out.
- A password needs 3 characters or more (the owner's choice), so the limit above is what slows guessing down.
- "Remember me" is always on. Changing the password, or "sign out other devices", ends all other sessions and cookies.
- Search engines are kept out by header, meta tag and `robots.txt`; a content security policy allows only this site's scripts.

## Deployment
- Assets and `vendor/` are built in GitHub Actions and uploaded as a release folder; the server needs neither Node nor Composer.
- Until the cutover, deploys come from `rebuild`, because `main` still publishes the old app.
- Development uses ports 8010 and 5183.
