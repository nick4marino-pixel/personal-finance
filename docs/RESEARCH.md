# Research and design notes

Researched December 2026. Goal: a personal system that helps save money, pay down debt sensibly, and keep bills on track, without handing
financial data to a third party.

## Existing open-source systems

| System | Approach | Stack | Strengths | Weaknesses for this use |
| --- | --- | --- | --- | --- |
| **Actual Budget** | Zero-based envelope budgeting (YNAB style) | Node, SQLite, single Docker container; local-first with optional encrypted sync | Simple, fast, clean; US bank sync via SimpleFIN (~$15/yr) | Budget-only, less reporting; needs Docker or hosting to self-run |
| **Firefly III** | Double-entry bookkeeping with budgets, bills, piggy banks, rules | PHP, MariaDB/Postgres, Docker | Rigorous reports, REST API, rules engine | Steep learning curve; weak US bank sync; heavy setup |
| **Sure** (community fork of the archived Maybe Finance) | Net worth, cash flow, AI assistant | Ruby on Rails, Postgres, Redis, Sidekiq | Polished dashboards, investments | Heavy to self-host; AGPL; more about net worth than budgeting |
| **GnuCash** | Desktop double-entry accounting | C/GTK desktop app | Mature, full accounting | Dated UI, no budgeting workflow focus |
| **Beancount / Ledger** | Plain-text accounting files | Python / C++ CLI, Fava web UI | Auditable, scriptable, version-controllable | Requires learning a syntax; data in files you must keep private |

Sources: beancount.io comparison of Firefly III vs Actual Budget (2026), selfhosting.sh "Personal
finance: pick the right tool", the Sure README (github.com/we-promise/sure).

## Budgeting methods considered

- **Zero-based / envelope**: every dollar of income is assigned a job; categories carry leftover
  money forward. Best fit for saving money because it forces trade-offs before spending.
- **50/30/20**: needs / wants / savings & debt split. Used here as the category groups, so the
  split is visible at a glance.
- **Pay yourself first**: savings goals and extra debt payments are budget lines, not leftovers.
- **Debt avalanche vs snowball**: both implemented; avalanche is the default because it minimizes
  interest. Federal loans on PSLF are excluded from extra payments, since prepaying a balance that
  will be forgiven after 120 qualifying payments is money lost.

## Decisions

1. **Build our own, browser-only.** Chosen over self-hosting Actual Budget (needs Docker/server) and a
   Python/Streamlit app (needs Python). A static web app runs anywhere with nothing to maintain.
2. **Local-first storage.** Data lives in the browser's localStorage with JSON backup/restore. No
   server, no credentials, no third party. The repository contains code only.
3. **CSV import first, bank sync later.** Every US bank and card offers CSV export; SimpleFIN Bridge
   is a low-cost read-only option to add automatic sync later.
4. **Integer cents** everywhere; pure logic in `src/lib` with unit tests.
5. **Stack**: React + TypeScript + Vite, PapaParse for CSV, Vitest. Builds to one self-contained HTML
   file.
