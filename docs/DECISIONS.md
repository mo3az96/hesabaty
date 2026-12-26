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
- An expense is not asked where it comes from: mine leaves the wallet, the household's leaves the week's wallet. Money is moved there
  first. Two exceptions are under the details, are named above the save button, and are off again after each save: someone paid it for me
  (I owe them), and I paid a household item from my own wallet (a loan to the fund). Fixed items leave the wallet too; the account stored
  with an old one is ignored. The server still accepts any wallet, for old operations and those waiting on a phone.
- Editing an operation paid from another account keeps that account and shows its name.
- A suggested description brings back its category and its person, never who paid or where from.
- When the everyday wallet is short, the warning also offers to bring the missing amount from its drawer. It opens the ordinary transfer,
  filled in; nothing moves until I save it. What was typed waits in the page's history entry and is there on return.
- After a new entry is saved the form starts over: today, the usual wallet, details closed. A date other than today is written above the
  save button.
- Description, category and person are matched after folding Arabic letters (hamza, taa marbuta, yaa) in search and suggestions.
- On the phone the bar has five equal places with "add" in the middle; the reports open from the header, or by tapping the month's card.
- An account can be archived only at zero balance. Built-in household accounts and automatic categories can only be renamed.

## Months and the household
- "Today" and "yesterday" are for what has happened: the history, statements, prices. Weeks, month starts and project deposits are plans
  and ranges, so they show the date.
- The month's label follows its start date; a payday after the 15th names the following month. The payday reminder uses the same rule.
- Until the next month starts, the last week stretches to today, because a late payday leaves those days in the old month.
- A short week's default share is rounded to whole pounds: it is cash.
- A week counts as started once money moves from the household drawer to the week's wallet during it, from any screen.
- "Left this week" is what the week's wallet holds, so a leftover carried over is on top of the new budget.
- A shortfall counts what the fund held when the month began. Covered in full, only the household screen mentions it; covered in part,
  both screens show what is still missing. A fund that was below zero counts as empty. No money moves by itself.
- My contribution is recognised from my transfers to the household, wherever they were entered. Expected contributions use today's
  list and amounts, also when looking at an old month.
- The weekly budget has no built-in default (this repository is public); the household screen asks for it.
- A payday in a month that already has a salary, by any screen, is refused with 409 `second_salary` until it is repeated with consent.
  With "start a new month" the month is the one that starts that day.
- Payday is several operations saved in one transaction, with UUIDs derived from the form's, so sending it twice changes nothing.

## Opening balances and wealth
- Each account has at most one opening balance, all on the same day. The day is settled with the first balance saved; changing it in
  the setup moves them all.
- Nothing is recorded for the project until the setup is finished, so that profit is never worked out on half the balances.
- Money that was in the project before the app is entered by correcting its opening balance, from the project page or the setup. It
  replaces the starting amount. Months whose profit is recorded keep it; only later profits use the new amount.
- The opening stake earns from its own day; later deposits after two months. Withdrawals come out of the newest deposit first.
- Profit is recorded for each 1st of the month since the opening, once. Missed months are made up; a deleted one stays deleted.
- Opening on the 1st, the app records that month's profit and what it pays itself; opening later, it does not. The setup says
  which, and warns when the instalments entered already include a month the app will record. It does not refuse: I may have paid ahead.
- Every share is a jam'iya of its own, and the profit may feed any number of them. It pays what is due and unpaid of each, in the
  order they were entered, until that month's profit runs out. Any shortfall is a reminder for that share, never taken from a wallet.
- After the shares come the fixed items marked as paid by the profit, in the same order: a personal expense out of "profit due", in full
  or not at all. One that does not fit does not hold back a smaller one after it. What is not paid stays in the unpaid list, for me.
- These items go by the calendar month, for "already paid", the unpaid list and the last month alike, because the profit does. By payday
  months, a late payday would put two firsts in one month and the second would be skipped.
- A month is split once, together with recording its profit. A share or an item added later waits for the next month. A month made up
  late counts what I paid by hand since.
- Only those items may be paid from "profit due"; the server refuses any other expense from it. One already recorded can still be
  corrected after its mark is taken off.
- The project page asks the same code that pays (`ProfitSplit`) where the next profit goes. While the setup is open, "next" is the first
  month that finishing it will record.
- "Another share" copies the months, the start, the instalments paid so far and both ticks. The name, instalment, turn and payout stay
  empty.
- A jam'iya's opening is the instalments paid, less the payout if it was already received; below zero it is a debt.
- The jam'iya's payout is not income: it is a transfer out of its account.
- Gold is valued at the 24k price by purity. A 21k shop price is converted when it is entered.
- Land counts at my share of its latest valuation. It has no movements.
- The profit rate has no default in the code (this repository is public).

## Prices
- Sources are classes behind one interface, listed in `config/prices.php` and tried in order. Dollar: open.er-api.com, then the
  public-domain currency-api. Gold: gold-api.com, then goldprice.dev. Two of them ask for a visible link; the prices screen has it.
- A price whose own timestamp is over 4 days old counts as a failure (markets close for a weekend). The app calls its price stale
  after 3 days without a successful fetch.
- Fetched twice a day. The hourly run only repeats a failed one.
- A jump of over 15% waits for confirmation. Confirming the dollar also moves gold, since it is the same jump.
- Typing a dollar price fixes it. Typing a shop's gold price measures the local gap and stays automatic, unless "fixed" is chosen.
  A gap beyond 30% is refused as a typing mistake.
- A shop price entered while no source answers is kept, and measured against the first world price that arrives within 3 days.
- Reminders about prices appear only while I hold dollars or gold.

## People
- A loan and a current account are the same kind of account; a loan also shows how much was repaid and may have an expected date.
- A second loan of the same person gets its own account, named "سلفة ...", so that each is paid back separately.
- What a loan amounted to is read from its movements in the direction of the first one.

## Zakat
- The app rules on nothing. The project stake, profit due, jam'iyas (either way), loans owed to me and land wait for a decision, stay
  out of the total, and mark the result incomplete.
- Gold is listed purchase by purchase, so gold that is worn can be judged separately.
- A person who owes me and a person I owe are separate questions, even when it is the same person on another day.
- One record per Hijri year. It is refused if the amount due changed since the page was opened.
- Payments are ordinary zakat expenses tied to their year. A year with payments cannot be deleted before them.
- Dates follow the Umm al-Qura calendar; the sighting in Egypt can differ by a day. The reminder shows from 7 days before Ramadan
  until it ends, unless that year is recorded.
- Clearing the trial data also clears zakat years and choices. The nisab weight and the rate stay.

## Reports
- "By person" is the person tagged on an expense. "Fixed" is what was paid from the fixed items list.
- The month going on is compared with the whole month before it, and says so.
- Net worth of the 1st is worked out again every hour while its month lasts, so that late entries count, then frozen. It starts once
  the opening balances are finished.

## Offline
- Only expense, income, household expense, transfer and the payment of a fixed item can be recorded without a connection. Edits,
  deletions and everything else need the server's answer, and say so.
- They wait in IndexedDB and are sent one at a time, in order, also across tabs. An operation leaves the phone only after the server
  confirmed it, and its UUID makes a repeated send harmless.
- No answer, 408, 429 and 5xx: tried again after 5 to 10 seconds, then at growing intervals up to 5 minutes, and at once when the connection
  returns. 401 and 419: the queue waits for a sign-in. Any other refusal goes to "محتاجة مراجعة" and the rest carries on.
- A server error that repeats 10 times for the same operation also goes to that list, so that it does not block the others for ever.
- Recorded offline, an operation that takes a balance below zero is refused when it is sent. It waits for my consent, as it would online.
- Balances on screen do not include what is still on the phone, and the app says so.
- An operation corrected on the phone after a first attempt that had in fact arrived is saved as an edit, not a second operation.
- The last answers of the server are kept for a week, per build, so the app opens at once. A page never opened on this phone needs a
  connection. Signing out clears all of it, after a warning if something is unsent. Until then it can be read by whoever unlocks the phone.
- The app opens from its stored files. A new version installs in the background and offers itself; it never reloads by itself.

## Backups
- Every copy lives on the server, so the app reminds me when 7 days pass without downloading one, counted from the end of the setup until
  the first. A download counts when the whole file has arrived, not when it was asked for. The operations' CSV does not count.
- No backup at all is a warning of its own. Clearing the trial data forgets its downloads.

## Security
- Sign-in is limited to 5 failures per address in 15 minutes. There is no limit across addresses: it would let a stranger lock the
  owner out.
- A password needs 3 characters or more (the owner's choice), so the limit above is what slows guessing down.
- "Remember me" is always on. Changing the password, or "sign out other devices", ends all other sessions and cookies.
- `Referrer-Policy` is `same-origin`: other sites learn nothing, and Sanctum needs the referrer to accept the app's own GET requests.
- Search engines are kept out by header, meta tag and `robots.txt`; a content security policy allows only this site's scripts.

## Deployment
- Assets and `vendor/` are built in GitHub Actions and uploaded as a release folder; the server needs neither Node nor Composer.
- Deploys come from `main` only. The old app, which kept its data in Google Sheets, is the tag `v4-sheets`.
- Development uses ports 8010 and 5183.
