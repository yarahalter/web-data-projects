# Audit – Books to Scrape

Publication audit before making the repository public. Sanitized: no secret values or personal data.

## How the audit was run
- **Tool:** the coding assistant Claude (Anthropic), started in a fresh session with the folder `books-to-scrape/` as its root.
- **Prompt:** the audit prompt from the submission guidelines, unchanged. We also asked it to search the whole Git history for a committed `.env` or secret key (without printing values) and to compare the README with the code.
- **Rules given to the auditor:** read only; do not print secret values, modify files, run project code, commit or push.
- **Round 1:** 8 December 2026, on commit `ca8badb`. **Round 2:** on commit `312cead`. **Round 3:** on commit `c56df88`.

## What was checked
- All project files, the root `.gitignore`, `git status` (clean; only ignored caches untracked), `git ls-files`.
- `git log --all -p` for `.env` files, Supabase secret keys (`sb_secret_…`), JWT keys and `service_role` strings.
- `.env.example` and the docstrings: placeholders only?
- README statements against the code: flags, file names, table and view names, test count.

## Round 1 – findings and decisions

| # | Finding | Type | Action needed? | What we did |
|---|---|---|---|---|
| 1 | Internal note ("rewrite before submitting") in the Learning section | confirmed | yes | Removed. We go through the Learning text ourselves. |
| 2 | The README links to `AUDIT.md`, which did not exist yet | confirmed | yes | Created this file. |
| 3 | Test setup incomplete: `requirements-dev.txt` only had `pytest`, but the tests import `bs4` and `requests` | confirmed | yes | `requirements-dev.txt` now starts with `-r requirements.txt`; README explains it. |
| 4 | README said "one broken page does not stop the run", but a failing **catalogue** page did stop it | confirmed | yes | The catalogue fetch is now inside `try`; the page is skipped and counted as an error. New test `test_broken_catalogue_page_is_skipped` (7 tests, all passing). |
| 5 | Real Supabase URL and **publishable** key in `frontend/app.js` | confirmed, intentional | check only | The publishable key is designed to be public. We checked the live project: row level security is **on** for all 4 tables, the only policies are `SELECT` for `anon`/`authenticated`, and both views use `security_invoker=true`. So the key can only read. The secret key is only in a local `.env` (ignored by Git). |
| 6 | A person's name in the root README | possible | yes | The name and GitHub handle were removed from the README and the AUDIT files (after round 3). |
| 7 | "Current data in Supabase …" cannot be verified | possible | yes | Now says "at the time of writing (December 2026)". |
| 8 | Column `scrape_runs.price_changes` is never filled | possible | yes (document) | Documented in the README; changes are counted by the `price_changes` view. We kept the column so the live table structure stays as in version 1. |
| 9 | `.gitignore` does not cover SQLite side files and coverage output | recommendation | yes | Added `*.db-journal`, `*.db-wal`, `*.db-shm`, `*.sqlite3`, `.coverage`, `htmlcov/`. |
| 10 | No `LICENSE` | recommendation | yes | After round 3 we chose the MIT licence (same as our first version); `LICENSE` is in the repository root. |

**Secrets:** no `.env` was ever committed; the only `.env*` file in the history is `.env.example` with placeholders; no secret key, JWT or `service_role` string anywhere in the history. Commit authors use `noreply` addresses.

## Round 2 – repeated audit after the fixes
- **When / how:** 8 December 2026, on commit `312cead` (after the fix commit `27de719`). Same audit prompt, new assistant session, read only. This time the auditor also had to check that every fix listed above is really in the code.
- **Result for this project:**
  - All round-1 fixes confirmed present (complete dev requirements, catalogue-page `try`, new test, README wording, `.gitignore` rules).
  - **New confirmed bug caused by our round-1 fix:** if every catalogue page failed (site or network down) and no `--pages` limit was set, the scraper would loop forever. **Fixed** in `c56df88`: it stops after 3 failed catalogue pages in a row (`MAX_FAILED_PAGES`). New test `test_scraper_stops_when_every_page_fails`.
  - Possible concern: `image_url` / `product_url` went into `src`/`href` without checking the scheme. **Fixed:** `safeUrl()` only allows `http(s)`.

## Round 3 – short re-check
- **When / how:** 8 December 2026, on commit `c56df88`, same rules. The auditor re-ran the checklist for all three projects and checked the round-2 fixes.
- **Result:** all round-2 fixes present and correct; no confirmed security or secret issues. Remaining points are listed below.
  - Possible concern: if the site ever answered every page number with HTTP 200 instead of 404, the loop would not end. **Fixed:** a page without book links now also ends the scrape. README updated.
  - Possible concern: `abc_class` and `book_id` went into the HTML without escaping (they come from our own database). **Fixed:** escaped / forced to a number.

## Our own checks
- `python -m pytest tests`: **8 passed** (parsing, broken page, site down, SQLite idempotency, views, report, correlation).
- End-to-end: a saved run (`--from-json`) → SQLite (`--sqlite`) → `analyse.py` → `insights.md` + 2 CSV files.
- Dashboard browser test with test data: catalogue, CSV export (1,000 rows, quotes in titles escaped correctly), Insights tab, category sorting and filtering, detail view. No JavaScript errors.
- Live Supabase project (read-only query): RLS on for `categories`, `books`, `scrape_runs`, `price_snapshots`; only `SELECT` policies for `anon`/`authenticated`; views `book_overview` and `price_changes` with `security_invoker=true`.

## Remaining limitations
- ~~No LICENSE~~ – **resolved after round 3:** MIT licence added in the repository root (same licence as the first version).
- ~~A person's name in the root README~~ – **resolved after round 3:** the name and GitHub handle were removed from all files and from the Git history (history rewritten with `git filter-repo`, commit references in this file updated).
- The scraper was not run against the live website during this audit (our test environment had no access to it); it was tested with saved data and HTML fixtures.
- Price changes in the database are simulated (documented and labelled).
- Finding no further issues does not prove the project is safe.
