# Money Hub roadmap

Based on research in December 2026. Figures marked *(verify)* came from secondary sources or search
results. Confirm them against the primary source before the app depends on them. Every figure the
app shows has an "as of" date and stays editable.

**Status (Dec 8, 2026): phases 1–3 are built and live.** Planner figures live in
`src/lib/figures.ts`, each with a source and date. Since this plan was written, PHFA's July 2026
limits were checked: $147,200 (1–2 people) and $171,700 (3+) in Philadelphia, $122,700 and $141,100
in Bucks, Chester, Delaware and Montgomery. The Philadelphia Homestead Exemption is $100,000.

## Phase 1: a safe, phone-first base
1. **Storage.** Move from localStorage to IndexedDB, with a versioned format and a migration from
   v1. Call `navigator.storage.persist()`. Add an encrypted backup export, and show "Last backed up"
   in words. Safari may clear site data after 7 days without a visit, and it's unclear whether
   installed apps are exempt.
2. **Restyle and dark mode.** Use the PhysGen look: Inter (self-hosted), white cards, #0071e3 blue,
   and a bottom tab bar. Dark mode follows the device, with a toggle in Settings.
3. **Installable app.** Use vite-plugin-pwa with `registerType: 'prompt'`, and set base, scope and
   start_url to `/personal-finance/`. Add an "Update ready" toast, a help sheet for Add to Home
   Screen on iPhone, and HashRouter. Put a meta CSP in place.
4. **Home screen.** Show "left to spend this week" with the line "leftover goes to <goal>", then
   bills due in the next 14 days (overdue first), then goals labeled on track or behind by $X.

## Phase 2: two people
5. **Encrypted sync.** This needs our approval before it's built.
   - Supabase free tier acts as a blind store, using anonymous sign-in and row-level security
     limited to household members.
   - Table `records(household_id, id, kind, ciphertext, nonce, hlc, deleted, seq bigserial)`.
   - Key: a random 256-bit household key, wrapped by a passphrase key from PBKDF2-SHA256 with
     600,000 iterations. Records use AES-GCM with a fresh 12-byte nonce, and the household and
     record IDs as additional data.
   - Merging: newest hybrid logical clock wins, with device ID as the tie-break. Deletes are kept
     as tombstones. Pulls go by server `seq`, never device time.
   - CSV rows get IDs from an HMAC of the row data, so importing the same statement on both phones
     doesn't duplicate.
   - Pairing a second device: a QR code whose link carries the secret after the `#`, then cleared
     from the address bar. The passphrase is generated from words, can be pasted, and goes on a
     printable recovery kit. A lost passphrase can't be recovered.
   - Fallback if this doesn't work out: Jazz. Google Drive's app folder can't be shared between
     two people.
6. **Owner tags.** Hers, his or ours on accounts and transactions, with equal fun money showing
   totals only. Optionally, a 50/50 or by-income split with a settle-up balance for shared costs.
7. **Weekly check-in.** Five steps in five minutes, shared between both phones. A monthly review
   asks six questions.
8. **Faster CSV review.** Confirm many at once, show rules that remember categories, and prompt
   "Imported. You can delete the CSV now."

## Phase 3: planning for the house and kids
9. **House planner.**
   - Compares conventional and FHA loans at 3–5%, 10% and 20% down. Shows principal and interest,
     property tax, insurance, plus PMI or FHA insurance. Shows "comfortable" (28/36) separately
     from "lender maximum" (Fannie Mae up to 50% DTI).
   - Philadelphia transfer tax is 4.578% total, usually split, so the buyer pays about 2.289%.
     Suburbs use a rate we enter. Philadelphia property tax is 1.3998%.
   - FHA mortgage insurance is 1.75% upfront plus about 0.55% a year. With under 10% down it lasts
     the life of the loan. Conventional PMI ends at 78% of the original value.
   - Student loans count differently by loan type. FHA counts 0.5% of the balance if the payment is
     $0 *(verify)*. Conventional loans can use a documented $0 IDR payment *(verify)*.
   - Cash target = down payment + closing costs + reserves, and the planner shows months to the
     goal.
   - Example: a $300k Philadelphia home at 5% down needs about $35k–45k in cash *(closing and
     reserve rules of thumb, verify)*.
10. **Assistance checker.**
    - PHFA Keystone Advantage: lesser of 4% or $6,000, 0%, 10 years. K-FIT: 5%, forgiven over
      10 years *(verify)*. Both need a 660 credit score.
    - Warn when savings left after closing would go over PHFA's **$50,000** cap.
    - HOMEstead is paused (Aug 2026).
    - Income limits for 1–2 people: about $143,200 in Philadelphia and $119,400 in the suburban
      counties *(verify)*.
    - Philly First Home: lesser of $10k or 6%, while funding lasts, with counseling required before
      the agreement of sale.
    - For combining programs, the app says "ask your lender".
11. **Bills replace the Sheet.** Include PSLF employment certification and IDR recertification
    dates.
12. **Kids fund.**
    - Birth costs about $3k–5k in cash; KFF found $2,854 out of pocket in 2022.
    - Childcare uses our own quotes. The PA infant center average is $14,910 a year (2024).
    - A leave-gap planner covers sick days, sick bank and unpaid FMLA weeks. PA has no state paid
      leave.
    - Reminders: the PA 529 deduction ($19k each, $38k married), the $100 Keystone Scholars grant,
      and Form 4547 for the $1,000 Trump account seed (children born 2025–2028).
    - Child Tax Credit, Dependent Care FSA ($7,500?) and care credit figures *(verify)*.
13. **Yearly "file jointly vs separately" check.**
    - Under RAP and IBR, filing separately leaves out the spouse's income. Compare the loan payment
      saved against the tax benefits lost.
    - Labeled as an estimate, with "check with a tax preparer".
    - A lower IDR payment can also help a conventional mortgage application.
14. **Savings nudges.** A payday-transfer reminder framed small ("$25 a week"), and "save more at
    our next raise", which comes back when a raise is logged.

## Leave out
Chat, bank linking, AI, credit scores, push notifications that need a server, per-account privacy
levels, and investment tracking.
