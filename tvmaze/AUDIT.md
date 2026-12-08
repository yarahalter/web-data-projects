# Audit – TVmaze ShowFinder

Publication audit before making the repository public. Sanitized: no secret values or personal data.

## How the audit was run
- **Tool:** the coding assistant Claude (Anthropic), started in a fresh session with the folder `tvmaze/` as its root.
- **Prompt:** the audit prompt from the submission guidelines, unchanged ("Audit this project for publication in a public GitHub repository …"). We also asked it to compare the README with the code and to look for unsafe handling of external data.
- **Rules given to the auditor:** read only; do not print secret values, modify files, run project code, commit or push.
- **Round 1:** 8 December 2026, on commit `9bb19ad`. **Round 2:** on commit `714f902`. **Round 3:** on commit `663185e`.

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
| 11 | No `LICENSE` file in the repository | recommendation | yes | After round 3 the MIT licence was added; `LICENSE` is in the repository root. |
| 12 | Content Security Policy `<meta>` tag | recommendation | no (for now) | Not added: the page must also work when opened as a local file, and the images come from changing TVmaze hosts. Documented here as a possible next step. |

**No secrets were found.** The project uses no API key. Commit authors use GitHub `noreply` addresses. The screenshots contain demo data only.

## Round 2 – repeated audit after the fixes
- **When / how:** 8 December 2026, on commit `714f902` (after the fix commit `71db2be`). Same audit prompt, new assistant session, read only. This time the auditor also had to check that every fix listed above is really in the code.
- **Result for this project:**
  - All round-1 fixes confirmed present (`DOMParser` in `plain()`, schedule values checked, `encodeURIComponent`, `int()`/`num()`, `safeImg()`, backup limits, `.gitignore` rule, local date, back button).
  - Possible concerns (low): one `data-wl` ID in the schedule and the season numbers in the season chart were not forced to numbers; the backup size was only checked after reading the whole file; `total` in an imported backup had no upper limit. **All fixed** in `663185e` (`int()`, `file.size` check before reading, `total` capped at 5,000).

## Round 3 – short re-check
- **When / how:** 8 December 2026, on commit `663185e`, same rules. The auditor re-ran the checklist for all three projects and checked the round-2 fixes.
- **Result:** all round-2 fixes present and correct; no confirmed security or secret issues. Remaining points are listed below.

## Our own checks
- Browser test (Playwright, TVmaze replaced by test data): search, watchlist, show page, season chart, "mark season as watched", single episodes, future episodes cannot be ticked, Up next, backup export → clear storage → import, wrong backup file refused, schedule URL with an unknown country and an injected parameter falls back safely.
- XSS check: a show name with `<img src=x onerror=alert(1)>` and a summary with `<img src=x onerror=alert(42)>` → no alert in the fixed version (the version before the fix showed the alert).

## My review
**Which findings needed action, and why.** This project has no secrets, so the important findings were about **untrusted data**: everything that comes from the TVmaze API, from the URL or from an imported backup file. Finding 3 was a real security problem. I proved it with a test (the alert appeared) before I fixed it, and tested again afterwards. Findings 4 to 7 were only "possible" problems, but each fix was small, so I fixed them all: numbers are forced to be numbers, image links must be `https`, and the URL and backup files are checked before they are used.

**What I decided not to change.** I did not add a Content Security Policy. The app must also work when someone simply opens `index.html` from their computer, and a strict policy would need testing in all these cases. I wrote this down as a possible next step instead.

**What surprised me.** I thought my `esc()` function made the app safe. The audit showed me that the danger can be in a place I did not think of: not when text is shown, but when HTML is only read. Since then I ask "where does this data come from?" for every value I put on the page.

**My decisions after the audits.** I chose the MIT licence for the repository. The TVmaze data itself stays under TVmaze's licence (CC BY-SA), which is credited in the footer. I removed every personal name from the repository and its history.

**What I would do differently next time.** Test with "evil" data (HTML in names, strange URLs) from the first day, not only at the end.

## Remaining limitations
- ~~No LICENSE~~ – **resolved after round 3:** MIT licence added in the repository root.
- No Content Security Policy (see finding 12).
- Not verified: what TVmaze could send in the future; the app treats all API data as untrusted.
- Finding no further issues does not prove the project is safe.
