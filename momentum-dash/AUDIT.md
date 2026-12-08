# Audit – Momentum Dash replica

Publication audit before making the repository public. Sanitized: no secret values or personal data.

## How the audit was run
- **Tool:** the coding assistant Claude (Anthropic), started in a fresh session with the folder `momentum-dash/` as its root.
- **Prompt:** the audit prompt from the submission guidelines, unchanged. We also asked it to check that the README matches the code (file names, storage keys, APIs, permissions).
- **Rules given to the auditor:** read only; do not print secret values, modify files, run project code, commit or push.
- **Round 1:** 8 December 2026, on commit `ca8badb`. **Round 2:** on commit `312cead`. **Round 3:** on commit `c56df88`.

## What was checked
- All 16 tracked files (code, `manifest.json`, icons, screenshots), the root `.gitignore`, `README.md` and `tools/take_screenshots.py`.
- `git status`, `git status --ignored`, the history of `momentum-dash/` and the commit authors.
- A search for API keys, tokens, passwords and personal data; one screenshot viewed.

## Round 1 – findings and decisions

| # | Finding | Type | Action needed? | What we did |
|---|---|---|---|---|
| C1 | The README links to `AUDIT.md`, which did not exist yet | confirmed | yes | Created this file. |
| C2 | Internal note ("rewrite before submitting") in the Learning section | confirmed | yes | Removed. We go through the Learning text ourselves. |
| C3 | No `LICENSE` file | confirmed | yes | After round 3 we chose the MIT licence (same as our first version); `LICENSE` is in the repository root. |
| C4 | "Delete all my data" set every key to `null` instead of removing it, so the README was not true | confirmed | yes | Added `store.remove()` (`chrome.storage.local.remove` / `localStorage.removeItem`) and used it. Tested: after the reset the stored keys are gone (only the weather cache is created again when the page reloads). |
| P1 | The geolocation prompt may not appear in an installed extension | possible | yes (README) | README now says Chrome may grant location without asking, and that setting a city avoids using the location. |
| P2 | Exact coordinates are sent to Open-Meteo, screen size to Picsum; the README did not say so | possible | yes | Coordinates are now rounded to 2 decimals (~1 km). README has a new "Privacy" paragraph. |
| P3 | Packing the extension creates a private key (`.pem`) and `.crx` that were not ignored | possible | yes | `*.pem`, `*.crx`, `*.zip` added to `.gitignore`. |
| R2 | List the manifest permissions with reasons | recommendation | yes | Added a "Permissions" paragraph to the README. |
| R3 | Small README details (city object, "last 60 done days", 12-hour clock without AM/PM, timer only switches while a tab is open); quote changed at UTC midnight | recommendation | yes | README corrected; the quote now uses the local date like the focus and photo. |
| R5 | Screenshots are about 1.6 MB each | recommendation | no | Kept as PNG so the text stays sharp; the total size is acceptable for this repository. |
| R6 | Credit for the Picsum photo in the screenshots | recommendation | already done | The page shows the photographer ("Photo: … · Picsum"), also in the screenshots. |

**No secrets were found:** no API keys, tokens or `.env` files in the project or its history (all APIs used need no key). Commit authors use `noreply` addresses; the screenshots show demo data only.

## Round 2 – repeated audit after the fixes
- **When / how:** 8 December 2026, on commit `312cead` (after the fix commit `27de719`). Same audit prompt, new assistant session, read only. This time the auditor also had to check that every fix listed above is really in the code.
- **Result for this project:**
  - All round-1 fixes confirmed present (`store.remove()` used by the reset, coordinates rounded, quote uses the local date, `.gitignore` rules for `.pem`/`.crx`/`.zip`, README privacy and permissions paragraphs).
  - No `innerHTML` with user data; links only accept `http(s)`; the manifest only asks for `storage` and `geolocation`.
  - Possible concerns: the README assistance line mentioned "tests" although there are no test files in this folder, and the privacy note did not say that Picsum also receives the date. **Fixed** in `c56df88`.
  - Recommendation (repository-wide): the screenshot workflow uses GitHub Actions by version tag, not by commit SHA. **Decision:** kept as is; the workflow uses no secrets and is only started by hand.

## Round 3 – short re-check
- **When / how:** 8 December 2026, on commit `c56df88`, same rules. The auditor re-ran the checklist for all three projects and checked the round-2 fixes.
- **Result:** all round-2 fixes present and correct; no confirmed security or secret issues. Remaining points are listed below.

## Our own checks
- Browser test (Playwright, with the weather and photo APIs replaced by test data): name, focus, streak over 3 days, links (a `javascript:` address is refused), timer (focus → break → 🍅 counter), settings (12-hour clock, °F, city search, hide quote), "Delete all my data". No JavaScript errors.
- The same test found two bugs before the audit: the centre layer blocked all clicks on the links and weather, and `initLinks` was called before `links.js` was loaded. Both fixed (see README → Learning).

## Remaining limitations
- ~~No LICENSE~~ – **resolved after round 3:** MIT licence added in the repository root (same licence as the first version).
- Not verified: whether Chrome shows a location prompt for the installed extension (README describes both cases).
- Finding no further issues does not prove the project is safe.
