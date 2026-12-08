# Money Hub

A private, local-first personal finance app: zero-based budget, bank/card CSV import, bills and
subscription audit, debt payoff planner (PSLF-aware), savings goals, and a dashboard that points
out ways to save.

**Your data never leaves your computer.** It is stored in your browser's local storage. There is no
server, no account, no bank login, and nothing is sent over the internet. Nothing personal belongs in
this repository.

## Use it

Open **https://nick4marino-pixel.github.io/personal-finance/** and add it to your Home Screen
(iPhone: Safari → Share → Add to Home Screen; Android: Chrome menu → Install app). It works offline
and shows "A new version is ready" when an update is out.

To work on it locally you need [Node.js](https://nodejs.org) 20 or newer:

```bash
npm install
npm run dev        # http://localhost:5173
npm run build && npx vite preview   # the real build at http://localhost:4173/personal-finance/
```

## First-time setup (about 15 minutes)

1. **More → Settings → Accounts.** Add each account by nickname (for example "Checking" and "Credit card")
   with today's balance. Never type account or card numbers.
2. **Transactions → Import.** On your bank's and card's websites, download the last 2–3 months of
   activity as CSV. Pick the account, choose the file, check the preview (spending should be red),
   and import. Re-importing overlapping dates is safe: duplicates are skipped.
3. **Categorize.** Tick "Only uncategorized" and pick a category for each. Each pick creates a rule,
   so next month's import categorizes most transactions automatically.
4. **Budget.** Click "Fill empty lines from 3-month average", then adjust until **Left to assign** is
   $0. Every dollar gets a job: bills, spending, debt, savings.
5. **Bills.** Add recurring bills and subscriptions. Mark each subscription Keep / Review / Cancel.
6. **Debts and Goals.** Add balances, APRs and minimums; set an extra monthly payment. Mark federal
   loans you're pursuing PSLF on as "forgiveness track".

## Weekly routine (about 5 minutes, Sundays)

Tap **Start check-in** on Home. It walks through five steps: import this week's CSVs (then delete
them), where the money went, what's coming up, send the week's leftover to a goal or roll it over,
and goal progress. The first check-in of a month adds last month in review. Both phones show
"Last check-in". On payday, Home lists what to move to each goal.

Planners are under **More**: House plan (monthly cost, cash to buy, help-buying programs),
Kids plan (birth cash, time off, childcare, reminders) and Taxes & loans (file jointly or
separately for PSLF). Every outside number has a source, a date, and can be changed.

## How it works

| Feature | Method |
| --- | --- |
| Budget | Zero-based / envelope (the approach used by YNAB and Actual Budget). Unspent money in a category rolls into next month; unassigned income rolls into "Left to assign". |
| Transfers | Credit card payments and moves between your own accounts go in "Transfers & card payments", which counts as neither income nor spending. |
| Debts | Month-by-month simulation of avalanche (highest APR first, least interest) or snowball (smallest balance first). Forgiveness-track loans are excluded from extra payments. |
| Import | Reads common CSV layouts: one signed Amount column, or separate Debit/Credit columns. Column guesses can be changed before importing. |
| Savings tips | Subscription totals, money saved by cancelling, overspent categories, "wants" above your 3-month average, unassigned income, high-interest debt. |

Money is stored as integer cents to avoid rounding errors.

## Develop

```bash
npm test           # unit tests for budget math, CSV import, debt payoff, dates
npm run lint
```

Code map: `src/lib/` holds pure logic (no React) and is what the tests cover; `src/views/` holds one
component per tab. See `docs/RESEARCH.md` for the research and design decisions behind it.

## Ideas for later

- Charts of spending and net worth over time.
- Import from the existing Google Sheets tracker.

## Sync between phones

1. Create a free project at supabase.com and run `supabase/schema.sql` in its SQL Editor (once).
2. On the first device: **More → Settings → Sync between phones → First device**. Paste the Project
   URL and the anon/publishable key, keep the suggested passphrase, and tap **Turn on sync**. Print
   the recovery kit.
3. On each other device: tap **Add a device** on the first one and scan the code with the camera.

Everything is encrypted on the device (AES-GCM, keys derived with HKDF from a random household
key; the passphrase-locked copy uses PBKDF2-SHA256 600k). Supabase stores only opaque IDs, edit
timestamps and ciphertext, and its tables can only be reached through the token-checked functions.
