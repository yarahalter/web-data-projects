# TVmaze API – ShowFinder

![Show page with progress, season ratings and episode checkboxes](screenshots/show.png)

| Search | Up next |
|---|---|
| ![Search](screenshots/search.png) | ![Up next](screenshots/upnext.png) |

Live demo: <https://yarahalter.github.io/web-data-projects/tvmaze/>

## Purpose
**ShowFinder** is a web app that connects to the public [TVmaze API](https://www.tvmaze.com/api) to find TV shows and **keep track of what you are watching**.

- **Search** any show and see poster, year, genres and rating.
- **Show page:** summary, network, status, next episode, cast, all episodes by season.
- **Episode tracker** *(new in version 2)*: tick the episodes you have watched, or a whole season with one click. A progress bar shows e.g. *17 / 42 watched · 40%*.
- **Season ratings** *(new)*: a chart of the average TVmaze episode rating per season, with the best season highlighted.
- **Up next** *(new)*: for every show on your watchlist, the next episode you have not seen, how many are left, and when the next new episode airs.
- **Tonight on TV:** the broadcast schedule for a country and date.
- **Watchlist** with progress per show, plus **export / import of a JSON backup** *(new)*.

Version 1 was a "find and save" app. In version 2 we turned it into a "what do I watch next" app, so the API data is combined with the user's own data (watched episodes).

## Data collection
All show data comes from the TVmaze REST API (`https://api.tvmaze.com`). It is free, needs no API key and allows CORS, so the browser calls it directly with `fetch`.

| Feature | Endpoint |
|---|---|
| Search | `GET /search/shows?q=<query>` |
| Show + cast + seasons + next episode | `GET /shows/<id>?embed[]=cast&embed[]=seasons&embed[]=nextepisode` |
| Episodes (incl. rating per episode) | `GET /shows/<id>/episodes` |
| Schedule | `GET /schedule?country=<code>&date=<YYYY-MM-DD>` |

All calls go through one function in `api.js`. TVmaze allows about 20 requests per 10 seconds, so:
- every response is **cached** (memory + `sessionStorage`), so going back to a page does not call the API again;
- on **HTTP 429** (too many requests) the app waits 2 seconds and retries once;
- `embed[]` loads cast, seasons and next episode in **one** request instead of four;
- *Up next* loads the shows **one after another**, not all at once.

The other data is entered by the user: which shows are on the watchlist and which episodes were watched.

## Data persistence
No server and no database: the data is personal and only needed in one browser.

| What | Where | Why |
|---|---|---|
| Watchlist | `localStorage` key `watchlist`: `{showId: {id, name, image, premiered, genres, rating, status, addedAt}}` | survives closing the browser; saving these fields lets the watchlist page load without API calls |
| Watched episodes | `localStorage` key `watched`: `{showId: {eps: [episodeIds], total, name}}` | episode IDs are stable in TVmaze. `total` (number of aired episodes) is saved when the show page is opened, so progress can be shown without loading all episodes again |
| Backup | a `showfinder-backup.json` file the user downloads | `localStorage` is per browser; the backup moves the data to another browser or device |
| API responses | `sessionStorage` (keys starting with `tvm:`) + memory | short-lived cache for the current visit only, because TVmaze data changes. It grows while you browse and is cleared when the tab is closed. |

Imported backups are **validated**: files over 2 MB are refused, only known fields with the right type and length are taken over, and image addresses must start with `https://`. The backup file contains your viewing history, so do not commit it to Git (`showfinder-backup*.json` is in `.gitignore`).

## User interaction
One page with hash navigation (`#/`, `#/show/2993`, `#/upnext`, `#/schedule`, `#/watchlist`), so the back button and bookmarks work.

1. **Search** a show (e.g. *Severance*) and click **+ Watchlist**.
2. Open a show. Tick episodes you have watched, or click **Mark season as watched**. Future episodes cannot be ticked. The progress bar and the season counters update immediately.
3. **Up next** shows where to continue for every show on the watchlist; shows with a new episode coming soon are listed first.
4. **Tonight on TV**: choose a country and a date.
5. **Watchlist**: all saved shows with their progress. **Export backup** downloads a JSON file; **Import backup** loads it again (also in another browser).

## Setup
No installation, no dependencies, no API key.

- **Online:** open the live demo.
- **Locally:** download the repository and open `tvmaze/index.html` in a browser, or run `python3 -m http.server` in the `tvmaze` folder and open <http://localhost:8000>.

Files: `index.html`, `style.css`, `api.js` (API client with cache and retry), `tracker.js` (watched episodes, progress, backup), `app.js` (views and router), `screenshots/`.

## Learning
**What I learned**
- How to read API documentation and pick the right endpoints. With `embed[]` I get a show, its cast and its next episode in **one** request instead of three. That matters because TVmaze only allows about 20 requests per 10 seconds.
- API data is often incomplete: many shows have no image, no rating or no network. The code has to work in every one of these cases.
- How to combine data from the API with the user's own data: the watched episodes are stored by their TVmaze ID, so they still match when the show is loaded again.

**Challenge 1 – a security hole I did not see.** I already escaped all API text with `esc()`. But to turn the HTML summaries into plain text, I put them into an invisible `div`. The audit said this can still run code. I tested it with a fake summary containing `<img src=x onerror=alert(42)>`, and the alert really appeared. I replaced it with `DOMParser`, which reads HTML without running anything, and the same test showed no alert. I learned that "invisible" does not mean "safe".

**Challenge 2 – where to store the progress.** The watchlist should show "12 / 30 watched" without loading every episode list again. I store the watched episode IDs per show and also the number of aired episodes. This number is updated whenever the show page or *Up next* is opened.

**Challenge 3 – data that only lives in one browser.** `localStorage` is lost when browser data is cleared. I added an export and import of a JSON backup. Because an imported file comes from outside, the app checks every field before using it and refuses files that are too big.

## Limitations and assistance
- Data stays in one browser (plus manual backups); there is no account or sync.
- "Aired" is decided by the air date (`airdate <= today`, using the local date), not by the exact air time or time zone.
- *Up next* makes 2 API calls per show; with a very long watchlist it gets slow because of the rate limit.
- The schedule lists 6 countries and only broadcast TV, not streaming services.
- **Assistance:** built with help from the AI assistant Claude (Anthropic) for code structure, debugging, browser tests with mocked API data and documentation. Data and images: TVmaze API (CC BY-SA 4.0). No external libraries. Screenshots made by `tools/take_screenshots.py` (Playwright) in GitHub Actions. The audit (see [AUDIT.md](AUDIT.md)) was run with Claude; we reviewed the findings and decided which ones to fix.
