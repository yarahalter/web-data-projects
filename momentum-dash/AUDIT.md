# Audit – Momentum Dash replica

Publication audit before making the repository public. Sanitized: no secret values or personal data.

## How the audit was run
- **Tool:** the coding assistant Claude (Anthropic), started in a fresh session with the folder `momentum-dash/` as its root.
- **Prompt:** the audit prompt from the submission guidelines, unchanged. We also asked it to check that the README matches the code (file names, storage keys, APIs, permissions).
- **Rules given to the auditor:** read only; do not print secret values, modify files, run project code, commit or push.
- **Round 1:** 8 December 2026, on commit `16296e1`. **Round 2:** after the fixes (see the end of this file).

## What was checked
- All 16 tracked files (code, `manifest.json`, icons, screenshots), the root `.gitignore`, `README.md` and `tools/take_screenshots.py`.
- `git status`, `git status --ignored`, the history of `momentum-dash/` and the commit authors.
- A search for API keys, tokens, passwords and personal data; one screenshot viewed.

## Round 1 – findings and decisions

| # | Finding | Type | Action needed? | What we did |
|---|---|---|---|---|
| C1 | The README links to `AUDIT.md`, which did not exist yet | confirmed | yes | Created this file. |
| C2 | Internal note ("rewrite before submitting") in the Learning section | confirmed | yes | Removed. We go through the Learning text ourselves. |
| C3 | No `LICENSE` file | confirmed | **open** | A licence still has to be chosen; not decided yet. |
| C4 | "Delete all my data" set every key to `null` instead of removing it, so the README was not true | confirmed | yes | Added `store.remove()` (`chrome.storage.local.remove` / `localStorage.removeItem`) and used it. Tested: after the reset the stored keys are gone (only the weather cache is created again when the page reloads). |
| P1 | The geolocation prompt may not appear in an installed extension | possible | yes (README) | README now says Chrome may grant location without asking, and that setting a city avoids using the location. |
| P2 | Exact coordinates are sent to Open-Meteo, screen size to Picsum; the README did not say so | possible | yes | Coordinates are now rounded to 2 decimals (~1 km). README has a new "Privacy" paragraph. |
| P3 | Packing the extension creates a private key (`.pem`) and `.crx` that were not ignored | possible | yes | `*.pem`, `*.crx`, `*.zip` added to `.gitignore`. |
| R2 | List the manifest permissions with reasons | recommendation | yes | Added a "Permissions" paragraph to the README. |
| R3 | Small README details (city object, "last 60 done days", 12-hour clock without AM/PM, timer only switches while a tab is open); quote changed at UTC midnight | recommendation | yes | README corrected; the quote now uses the local date like the focus and photo. |
| R5 | Screenshots are about 1.6 MB each | recommendation | no | Kept as PNG so the text stays sharp; the total size is acceptable for this repository. |
| R6 | Credit for the Picsum photo in the screenshots | recommendation | already done | The page shows the photographer ("Photo: … · Picsum"), also in the screenshots. |

**No secrets were found:** no API keys, tokens or `.env` files in the project or its history (all APIs used need no key). Commit authors use `noreply` addresses; the screenshots show demo data only.

## Round 2 – check after the fixes
See below.
