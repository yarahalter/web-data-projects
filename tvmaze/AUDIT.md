# Audit – TVmaze ShowFinder

Publication audit before making the repository public. Sanitized: no secret values or personal data.

## How the audit was run
- **Tool:** the coding assistant Claude (Anthropic), started in a fresh session with the folder `tvmaze/` as its root.
- **Prompt:** the audit prompt from the submission guidelines, unchanged ("Audit this project for publication in a public GitHub repository …"). We also asked it to compare the README with the code and to look for unsafe handling of external data.
- **Rules given to the auditor:** read only; do not print secret values, modify files, run project code, commit or push.
- **Round 1:** 8 December 2026, on commit `16296e1`. **Round 2:** on commit `43ac45b`. **Round 3:** on commit `08ed4e6`.

## What was checked
- All tracked files (`README.md`, `index.html`, `style.css`, `api.js`, `app.js`, `tracker.js`, `screenshots/*.png`), the root `.gitignore` and `README.md`.
- `git status` (clean), `git ls-files`, the Git history of `tvmaze/` and the commit authors.
- A search for keys, tokens, passwords and e-mail addresses.
- README statements compared with the code: endpoints, storage keys, file names, routes.
- How data from the API and from imported files gets into the page.

## Round 1 – findings and decisions

| # | Finding | Type | Action needed? | What we did |
|---|---|---|---|---|
| 1 | The README links to `AUDIT.md`, but the file did not exist yet | confirmed | yes | Created this file. |
| 2 | An internal note ("rewrite before submitting") left as an HTML comment in the Learning section | confirmed | yes | Removed the comment. We go through the Learning text ourselves. |
| 3 | **Summaries made into plain text unsafely:** `div.innerHTML = summary` on an element of the live page runs `<img onerror=…>`, even if the element is never shown | confirmed | **yes (security)** | Replaced with `DOMParser`, which creates an inert document. **Verified:** with a fake summary containing `<img src=x onerror=alert(42)>`, the old version showed the alert twice; the fixed version shows none. |
| 4 | Schedule: `country` and `date` were taken from the URL and put into the API request unchecked | confirmed (low impact) | yes | Only countries from the list and dates matching `YYYY-MM-DD` are accepted; `api.js` also uses `encodeURIComponent`. Tested with `#/schedule?c=XX&d=…%26evil=1` → falls back to US and today. |
| 5 | Numbers from the API (ratings, season/episode numbers, IDs) went into HTML without checks | possible | yes (cheap to fix) | New helpers `int()` / `num()` force them to numbers before they are inserted. |
| 6 | Image URLs (API and imported backup) were not restricted | possible | yes | New `safeImg()` only accepts `https://` URLs. |
| 7 | Backup import had no size limits | possible | yes | Files over 2 MB are refused; genres, status and episode lists are limited in length. |
| 8 | A user's backup file could be committed by accident | possible | yes | `showfinder-backup*.json` added to `.gitignore`. |
| 9 | Small README mismatches: watchlist record also stores `id`; heading "On TV" vs "Tonight on TV"; `today()` used the UTC date; "tests" mentioned in assistance | confirmed | yes | README and heading corrected; `today()` now uses the local date; assistance now says "browser tests with mocked API data". |
| 10 | `href="javascript:history.back()"` | recommendation | yes | Replaced with a button and an event listener. |
| 11 | No `LICENSE` file in the repository | recommendation | yes | After round 3 we chose the MIT licence (same as our first version); `LICENSE` is in the repository root. |
| 12 | Content Security Policy `<meta>` tag | recommendation | no (for now) | Not added: the page must also work when opened as a local file, and the images come from changing TVmaze hosts. Documented here as a possible next step. |

**No secrets were found.** The project uses no API key. Commit authors use GitHub `noreply` addresses. The screenshots contain demo data only.

## Round 2 – repeated audit after the fixes
- **When / how:** 8 December 2026, on commit `43ac45b` (after the fix commit `e5c5158`). Same audit prompt, new assistant session, read only. This time the auditor also had to check that every fix listed above is really in the code.
- **Result for this project:**
  - All round-1 fixes confirmed present (`DOMParser` in `plain()`, schedule values checked, `encodeURIComponent`, `int()`/`num()`, `safeImg()`, backup limits, `.gitignore` rule, local date, back button).
  - Possible concerns (low): one `data-wl` ID in the schedule and the season numbers in the season chart were not forced to numbers; the backup size was only checked after reading the whole file; `total` in an imported backup had no upper limit. **All fixed** in `08ed4e6` (`int()`, `file.size` check before reading, `total` capped at 5,000).

## Round 3 – short re-check
- **When / how:** 8 December 2026, on commit `08ed4e6`, same rules. The auditor re-ran the checklist for all three projects and checked the round-2 fixes.
- **Result:** all round-2 fixes present and correct; no confirmed security or secret issues. Remaining points are listed below.

## Our own checks
- Browser test (Playwright, TVmaze replaced by test data): search, watchlist, show page, season chart, "mark season as watched", single episodes, future episodes cannot be ticked, Up next, backup export → clear storage → import, wrong backup file refused, schedule URL with an unknown country and an injected parameter falls back safely.
- XSS check: a show name with `<img src=x onerror=alert(1)>` and a summary with `<img src=x onerror=alert(42)>` → no alert in the fixed version (the version before the fix showed the alert).

## Remaining limitations
- ~~No LICENSE~~ – **resolved after round 3:** MIT licence added in the repository root (same licence as the first version).
- No Content Security Policy (see finding 12).
- Not verified: what TVmaze could send in the future; the app treats all API data as untrusted.
- Finding no further issues does not prove the project is safe.
