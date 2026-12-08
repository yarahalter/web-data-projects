# Audit – Books to Scrape

Publication audit before making the repository public. Sanitized: no secret values or personal data.

## How the audit was run
- **Tool:** the coding assistant Claude (Anthropic), started in a fresh session with the folder `books-to-scrape/` as its root.
- **Prompt:** the audit prompt from the submission guidelines, unchanged. We also asked it to search the whole Git history for a committed `.env` or secret key (without printing values) and to compare the README with the code.
- **Rules given to the auditor:** read only; do not print secret values, modify files, run project code, commit or push.
- **Round 1:** 8 December 2026, on commit `16296e1`. **Round 2:** after the fixes (see the end of this file).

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
| 6 | A person's name in the root README | possible | **ask** | Consent needed before submission. |
| 7 | "Current data in Supabase …" cannot be verified | possible | yes | Now says "at the time of writing (December 2026)". |
| 8 | Column `scrape_runs.price_changes` is never filled | possible | yes (document) | Documented in the README; changes are counted by the `price_changes` view. Dropping the column would need a change to the live database, which we did not want for this. |
| 9 | `.gitignore` does not cover SQLite side files and coverage output | recommendation | yes | Added `*.db-journal`, `*.db-wal`, `*.db-shm`, `*.sqlite3`, `.coverage`, `htmlcov/`. |
| 10 | No `LICENSE` | recommendation | **open** | A licence still has to be chosen. |

**Secrets:** no `.env` was ever committed; the only `.env*` file in the history is `.env.example` with placeholders; no secret key, JWT or `service_role` string anywhere in the history. Commit authors use `noreply` addresses.

## Round 2 – check after the fixes
See below.
