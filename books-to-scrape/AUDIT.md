# Audit – Books to Scrape

Publication audit before making the repository public. Sanitized: no secret values or personal data.

## How the audit was run
- **Tool:** the coding assistant Claude (Anthropic), started in a fresh session with the folder `books-to-scrape/` as its root.
- **Prompt:** the audit prompt from the submission guidelines, unchanged. We also asked it to search the whole Git history for a committed `.env` or secret key (without printing values) and to compare the README with the code.
- **Rules given to the auditor:** read only; do not print secret values, modify files, run project code, commit or push.
- **Round 1:** 8 December 2026, on commit `9bb19ad`. **Round 2:** on commit `714f902`. **Round 3:** on commit `663185e`.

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
| 6 | "Current data in Supabase …" cannot be verified | possible | yes | Now says "at the time of writing (December 2026)". |
| 7 | Column `scrape_runs.price_changes` is never filled | possible | yes (document) | Documented in the README; changes are counted by the `price_changes` view. We kept the column so the live table structure stays as in version 1. |
| 8 | `.gitignore` does not cover SQLite side files and coverage output | recommendation | yes | Added `*.db-journal`, `*.db-wal`, `*.db-shm`, `*.sqlite3`, `.coverage`, `htmlcov/`. |
| 9 | No `LICENSE` | recommendation | yes | After round 3 the MIT licence was added; `LICENSE` is in the repository root. |

**Secrets:** no `.env` was ever committed; the only `.env*` file in the history is `.env.example` with placeholders; no secret key, JWT or `service_role` string anywhere in the history. Commit authors use `noreply` addresses.

## Round 2 – repeated audit after the fixes
- **When / how:** 8 December 2026, on commit `714f902` (after the fix commit `71db2be`). Same audit prompt, new assistant session, read only. This time the auditor also had to check that every fix listed above is really in the code.
- **Result for this project:**
  - All round-1 fixes confirmed present (complete dev requirements, catalogue-page `try`, new test, README wording, `.gitignore` rules).
  - **New confirmed bug caused by our round-1 fix:** if every catalogue page failed (site or network down) and no `--pages` limit was set, the scraper would loop forever. **Fixed** in `663185e`: it stops after 3 failed catalogue pages in a row (`MAX_FAILED_PAGES`). New test `test_scraper_stops_when_every_page_fails`.
  - Possible concern: `image_url` / `product_url` went into `src`/`href` without checking the scheme. **Fixed:** `safeUrl()` only allows `http(s)`.

## Round 3 – short re-check
- **When / how:** 8 December 2026, on commit `663185e`, same rules. The auditor re-ran the checklist for all three projects and checked the round-2 fixes.
- **Result:** all round-2 fixes present and correct; no confirmed security or secret issues. Remaining points are listed below.
  - Possible concern: if the site ever answered every page number with HTTP 200 instead of 404, the loop would not end. **Fixed:** a page without book links now also ends the scrape. README updated.
  - Possible concern: `abc_class` and `book_id` went into the HTML without escaping (they come from our own database). **Fixed:** escaped / forced to a number.

## Our own checks
- `python -m pytest tests`: **8 passed** (parsing, broken page, site down, SQLite idempotency, views, report, correlation).
- End-to-end: a saved run (`--from-json`) → SQLite (`--sqlite`) → `analyse.py` → `insights.md` + 2 CSV files.
- Dashboard browser test with test data: catalogue, CSV export (1,000 rows, quotes in titles escaped correctly), Insights tab, category sorting and filtering, detail view. No JavaScript errors.
- Live Supabase project (read-only query): RLS on for `categories`, `books`, `scrape_runs`, `price_snapshots`; only `SELECT` policies for `anon`/`authenticated`; views `book_overview` and `price_changes` with `security_invoker=true`.

## My review
**Which findings needed action, and why.** The most important check was about secrets, because this is the only project with a database and a secret key. The audit confirmed that `.env` was never committed and that only `.env.example` with placeholders is in Git. The key in `frontend/app.js` is the **publishable** key, which is made to be public. I did not just trust that: I checked in the live database that row level security is on and that the public key can only read. I also fixed the test setup (`requirements-dev.txt`), because someone who wants to try my project must be able to run the tests with the instructions in the README.

**The finding that taught me the most.** In round 2 the auditor found that my own fix from round 1 could make the scraper run forever when the website is down. This showed me why the guidelines ask to repeat the audit: a fix can create a new problem. Now there is a limit of 3 failed pages and a test for exactly this case.

**What I decided not to change.** The column `scrape_runs.price_changes` is never filled. I kept it and documented it, because removing it would change the structure of the live database that the dashboard already uses.

**Why this project looks the way it does.** My first version used a TypeScript Edge Function in Supabase and a 3D bookshelf. I started again from scratch with Python because I wanted price history and analysis features, and a scraper I can test offline. For the audit this was helpful: the Python scraper has tests, so I could check the fixes from round 1 and 2 instead of only reading the code.

**My decisions after the audits.** I decided that the Insight numbers should be calculated by the database (four views in Supabase), not only in the browser, so the database does the analysis and the dashboard only shows it. I kept the scraper in Python and running on my computer, which keeps it simple to test. I chose the MIT licence, so others may reuse the code as long as they keep the licence text.

**What I would do differently next time.** Write the tests at the same time as the scraper, not afterwards, and test the "site is down" case from the beginning.

## Remaining limitations
- ~~No LICENSE~~ – **resolved after round 3:** MIT licence added in the repository root.
- The scraper was not run against the live website during this audit (our test environment had no access to it); it was tested with saved data and HTML fixtures.
- Price changes in the database are simulated (documented and labelled).
- Finding no further issues does not prove the project is safe.
