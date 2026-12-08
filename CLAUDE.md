# Instructions for Claude in this repo

You're working on **Money Hub**, our household finance website. The repo is
`nick4marino-pixel/personal-finance` (public, on my personal GitHub account) and it's live at
https://nick4marino-pixel.github.io/personal-finance/. Never put it in, or copy it from, the EZA
Physics organization. Background: `README.md`, `docs/RESEARCH.md`, and `docs/ROADMAP.md`.

## What it's for
My fiancée and I use Money Hub together to get our finances in order and save for a house and
kids. It replaces our Bills & Finances Google Sheet. Every screen answers one of three questions:
**where is our money going, what's due soon, and are we on track for our goals?**

## Who uses it
- Two people sharing one household plan, each on their own phone and laptop. The phone is the main
  device: design for 375px wide and one thumb first, then widen for a laptop.
- We both work public-service jobs in the Philadelphia area, Pennsylvania (federal loans on PSLF).
  Planning tools should use Pennsylvania and Philadelphia rules.
- Neither of us is an accountant. Use plain words like "money in", "money out", "left to spend",
  "on track". Avoid words like "ledger", "debit", "accrual" and "allocation".

## Product rules (from research, see docs/ROADMAP.md)
- **One shared plan.** The shared "ours" view is the default. Every account and transaction has an
  owner tag: hers, his, or ours. Each person gets equal "fun money" that shows a total only, with
  no line items.
- **The home screen shows a weekly number**, "left to spend this week", along with "leftover goes to
  <goal>". Never show an exact monthly money-left number on the home screen. Research found that
  causes overspending late in the month. Under it, show bills due in the next 14 days (overdue
  first) and each goal as "on track" or "behind by $X".
- **Few goals, named.** Keep a few named goal pots (house, kids, emergency) under one umbrella.
  Progress bars count money already saved, and big goals show milestones. Reminders always name the
  goal. Generic reminders don't work.
- **Weekly check-in.** Keep it to five minutes and five steps: import, where it went, coming up,
  leftover to a goal or roll over, goal progress. Both phones show "Last check-in: Sunday".
- **Frame saving small**, like "$25 a week" rather than "$100 a month". Support a "save more at our
  next raise" commitment.
- **Every outside figure** (rates, program limits, tax rules) has a source link and an "as of"
  date, stays editable, and says "check with your lender" or "check with a tax preparer" where it
  applies. Never present an estimate as advice.
- **Leave out:** chat, bank linking, AI, credit scores, push notifications that need a server, and
  per-account privacy levels.

## Design
- Use a light style like PhysGen: Inter (self-hosted), a soft background, white cards with rounded
  corners and gentle shadows, and accent blue #0071e3. Put one blue primary button on each screen,
  with everything else as quiet secondary buttons.
- **Dark mode** follows the device by default, with a toggle in Settings. Use #1c1c1e cards on a
  #000 or #111 background, #f5f5f7 text, and #a1a1a6 for muted text. Set one `theme-color` meta tag
  for each scheme.
- **Money:** $1,234.56 with tabular numbers. Negatives use a true minus sign in orange plus a word
  or icon, like −$12.00 over. Use the same number of decimals within a list. Never let color alone
  carry meaning.
- **Charts:** blue and orange, labeled directly, with at most 3 or 4 colors.
- **Phone layout:** a bottom tab bar with safe-area padding (`viewport-fit=cover`), tap targets at
  least 44px, inputs at least 16px so iOS doesn't zoom (never disable zoom), `inputmode="decimal"`
  for amounts, `dvh`/`svh` heights, and nothing that only works on hover.
- Show empty states that say what to do next. Errors say what happened and how to fix it. Use
  sentence case and short text, with no exclamation marks or cheerleading.
- It must work in iPhone Safari (including installed to the Home Screen), Android Chrome, and
  Chrome on a Chromebook or Mac.

## Data and privacy (non-negotiable)
- **The repo is public.** Never commit real names, account numbers, balances, statements, CSVs,
  backups, keys, or anything personal. Demo data must be obviously fake.
- Bank data comes only from CSV files we download, import, then delete. Parse them on the device.
  No bank logins, Plaid, or SimpleFIN.
- **Storage:** use IndexedDB, with all money as integer cents. Version the saved format and migrate
  old shapes. Request `navigator.storage.persist()`. Offer an encrypted backup export, and show
  "Last synced" or "Last backed up" in words.
- **Sync:** end-to-end encrypted, so the server only ever stores ciphertext. The planned design is
  in docs/ROADMAP.md (Supabase free tier as a blind store, PBKDF2-SHA256 600k plus a wrapped
  AES-GCM household key, hybrid-clock last-edit-wins, tombstones, QR pairing, a printable recovery
  kit). The app works offline and syncs when it can. The Supabase anon key may be committed. The
  `service_role` key never may.
- **Security:** GitHub Pages can't send headers, so put a strict Content-Security-Policy in a meta
  tag that allows connections only to the sync host. No analytics, trackers, ads, external fonts or
  CDNs, or AI. Every page under nick4marino-pixel.github.io shares one origin, so never host
  untrusted pages there.

## How to work
- Push straight to `main`, with no pull requests. I'm the only builder. Each push deploys through
  `.github/workflows/pages.yml`.
- Before every push, `npm test`, `npm run lint` and `npm run build` must all pass. Then open the
  built app at phone size (375×812) and laptop size (1280×800), in light and dark mode, check the
  screens you touched, and make sure there are no console errors.
- Make one feature or fix per commit. The title says what changed for us in plain words, like
  "Bills: overdue bills show at the top", not "refactor BillList".
- **Never break saved data.** When the format changes, migrate it and add a test that loads data
  saved by the previous version.
- Keep money math and planners in `src/lib/` as pure functions, with unit tests for every
  calculation. Each view gets one component in `src/views/`.
- If a request is unclear, pick the most likely meaning, build it, and say which way you went.
  **Ask first** before anything that deletes data, or changes sync, encryption, or the saved format
  in a way that can't be migrated.
- When you're done, give me the live link and two or three lines on what to try.
