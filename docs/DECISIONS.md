# Decisions

The test for every decision: recording an expense takes one line and one tap. What does not serve that is left out.

## Shape
- `backend/` is a Laravel 12 API under `/api/v1`; `frontend/` is a React 18 + TypeScript SPA. The build goes to `backend/public/app`
  and Laravel serves it, so there is one origin and cookie sign-in (Sanctum) needs no CORS.
- Money is `DECIMAL(15,2)`, `BigDecimal` in PHP and a string in JSON. The phone adds strings up in whole piastres (`BigInt`), never floats.
- All Arabic text is in `backend/lang/ar` and `frontend/src/i18n/ar.ts`. MariaDB 10.11 in CI, like the server. PHP 8.3.

| Table | Holds |
|---|---|
| `lines` | the notebook: client UUID, ledger (`me`, `house`), date, description, signed amount, drawer or not, person, version |
| `people` | names to put beside my own lines |
| `holdings` | what I own outside the notebook: an amount, dollars or grams of gold |
| `prices` | the dollar and a gram of 24k now, one row each, no history |
| `settings` | whether my cash counts for zakat, and when a backup was last downloaded |

## Notebook
- A balance is always `SUM(amount)` of the lines that are there. Nothing is stored beside it, nothing else feeds it, and it may go negative.
- The server gives the facts (both balances, what earlier months left, the month's lines). The phone works out income, spending, the
  drawer and the totals per person from the lines, so that lines still waiting on it are counted by the same code.
- A drawer line is a line like any other, marked. The drawer's own money is a holding, which I correct by hand.
- "باقي من الشهر اللي فات" stands at the top of the list, where it is seen without scrolling to the 1st. Zero is not shown.
- A person's total is net: income tagged with them takes away from it. Lines of the house or the drawer carry no person.
- Touching a person's total shows only their lines of that month. The month's own totals stay as they are. A second touch, another month or
  the other ledger shows everything again.
- `بن 120` splits only when the amount box is empty, and only on a last word that is a proper amount: two decimals at most, not zero.
- Suggestions come from the selected ledger, the latest 300 descriptions, matched after folding Arabic letters.
- Lines are addressed by the UUID the phone made, so a line can be undone before the phone hears that it arrived.
- An edit or deletion of an outdated copy is refused (409).
- The message with "تراجع" appears at the top: while I go on writing, the keyboard covers the bottom.
- Searching is within the selected ledger, in every month, and shows the latest 200.

## Holdings
- All I own = my ledger's balance + the holdings. The phone adds it up, with its waiting lines. House money is never in it.
- The rate shown is rounded to piastres and the value is worked out with it, so the multiplication can be checked by eye.
- Gold is priced per gram of 24k by purity. A price typed for 21k is converted, and holds for every karat.
- "آخر تعديل" is when the number was last saved, also if it stayed the same. Moving an item or ticking it for zakat does not change it.
- Dollars and gold start counted for zakat, and so does my cash; any other item starts uncounted, because the app cannot tell cash in
  a bank from a share in a project.

## Prices
- Dollar: open.er-api.com, then currency-api. Gold: gold-api.com, then goldprice.dev; listed in `config/prices.php`. Two of them ask for a
  visible link, which is under the holdings. A price over 4 days old by its own date counts as a failure.
- Fetched once a day; the hourly job only repeats a failed one. The first dollar or gold item fetches at once.
- A typed price stays until "خليه يتحدث لوحده". Automatic gold is worked out with the dollar in use, typed or not.

## Offline
- Every new line goes through the queue on the phone, also with a connection, so it shows at once either way. It is sent in order, leaves
  the phone only after the server confirmed it, and its UUID makes a repeated send harmless.
- No answer, 408, 429 and 5xx are tried again, at growing intervals up to 5 minutes. 401 and 419 wait for a sign-in. A line the server
  refuses, or fails on 10 times, is shown at the top of the page to send again or delete.
- Taking back a line whose send got no answer: it leaves the page at once, and is then sent and deleted, in case the server had it.
- Editing and deleting need a connection. A line still waiting cannot be opened.
- A month that begins without a connection opens as an empty page with the balances carried over.
- The last answers are kept for a week, per build. Signing out clears everything on the phone, after a warning if something is unsent.

## Coming from the accounting app (January 2027)
- One migration drops its tables and keeps the user. It stops, before changing anything, without a user or a backup from the last hour,
  and puts that backup aside where the clean-up does not reach it.
- The notebook uses a new database on the phone and deletes the old one, so nothing waiting in the old app can reach the new server. An old
  page that is open is reloaded once.
