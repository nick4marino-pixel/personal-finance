# Instructions for Claude in this repo

You're working on **Money Hub**, my personal finance website. The repo is
`nick4marino-pixel/personal-finance` (public, on my personal GitHub account). It's live at
https://nick4marino-pixel.github.io/personal-finance/. Never put it in, or copy it from, the EZA
Physics organization. Read `README.md` and `docs/RESEARCH.md` for background.

## What it's for
My fiancée and I use Money Hub together to get our finances in order and save for big goals like
a house and kids. It replaces our Bills & Finances Google Sheet. Every screen should help answer
three questions: where our money is going, what's due soon, and whether we're on track for our goals.

## Who uses it
- Two people sharing one household budget, each on their own phone and laptop. Phones are the
  main device, so design for a phone first (375px wide, one thumb), then widen for a laptop.
- Neither of us is an accountant. Use plain words like "money in", "money out", "left to spend",
  and "on track". Avoid jargon like "ledger", "debit", or "accrual".

## Design
- Use a light style like PhysGen: Inter font, soft background, white cards with rounded corners
  and gentle shadows, and the accent blue #0071e3. Keep one blue (primary) button per screen.
  Everything else is a quiet secondary button.
- Include a dark mode. It follows the device setting by default, with a toggle in Settings.
  Dark colors: #1c1c1e cards on #000/#111 background, #f5f5f7 text, #a1a1a6 muted.
- Use green for good and orange or red for warnings. Never use color alone to carry meaning,
  so always pair it with a word or icon.
- Big, readable numbers. Write money like $1,234.56, with negatives as −$12.00 in orange.
- Show empty states that say what to do next. Error messages should be plain: what happened and
  how to fix it.
- Sentence case everywhere. Keep text short. No exclamation marks or cheerleading.
- It must work on iPhone Safari, Android Chrome, and Chrome on a Chromebook or Mac. Tap targets
  should be at least 44px, and there should be no hover-only features.

## Privacy (non-negotiable)
- The repo is public. Never commit real names, account numbers, balances, statements, CSVs,
  backups, keys, or anything personal. Demo data must be obviously fake.
- Bank data comes from CSV files we download and import, then delete. No bank logins, Plaid, or
  SimpleFIN.
- To share between our phones and laptops, sync only end-to-end encrypted data. It's encrypted
  in the browser with a household passphrase before it leaves the device, so the sync service
  only ever stores unreadable data. The app still works offline and syncs when it can.
- No analytics, trackers, ads, or AI features inside the app.

## How to work
- Push straight to `main`. There's no PR review, because I'm the only builder. Each push
  deploys the site through GitHub Actions.
- Before every push, these must all pass: `npm test`, `npm run lint`, and `npm run build`. Then
  open the built app in a phone-sized and a laptop-sized window, in light and dark mode, and
  check for console errors.
- Make one feature or fix per commit. The commit title should say what changed for us, in
  plain words. For example, "Bills: overdue bills show at the top", not "refactor BillList".
- Never break saved data. When the saved data format changes, migrate the old shape and add a
  test that loads data saved by the previous version.
- All money is integer cents. Keep money math in `src/lib/`, with unit tests for every
  calculation.
- If a request is unclear, choose the most likely meaning, build it, and tell me which way you
  went. Ask before anything that deletes data or changes how syncing or encryption works.
- When you're done, give me the live link and two or three lines on what to try.
