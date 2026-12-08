# Audit – TVmaze ShowFinder

Publication audit before making the repository public. Sanitized: no secret values or personal data.

## How the audit was run
- **Tool:** the coding assistant Claude (Anthropic), started in a fresh session with the folder `tvmaze/` as its root.
- **Prompt:** the audit prompt from the submission guidelines, unchanged ("Audit this project for publication in a public GitHub repository …"). We also asked it to compare the README with the code and to look for unsafe handling of external data.
- **Rules given to the auditor:** read only; do not print secret values, modify files, run project code, commit or push.
- **Round 1:** 8 December 2026, on commit `16296e1`. **Round 2:** after the fixes (see the end of this file).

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
| 11 | No `LICENSE` file in the repository | recommendation | **open** | A licence still has to be chosen. Not decided yet (see "Remaining limitations"). |
| 12 | Content Security Policy `<meta>` tag | recommendation | no (for now) | Not added: the page must also work when opened as a local file, and the images come from changing TVmaze hosts. Documented here as a possible next step. |

**No secrets were found.** The project uses no API key. Commit authors use GitHub `noreply` addresses. The screenshots contain demo data only.

## Round 2 – check after the fixes
See below.
