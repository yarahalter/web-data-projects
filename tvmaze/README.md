# TVmaze API – ShowFinder

## Purpose
**ShowFinder** is a small web app that connects to the public [TVmaze API](https://www.tvmaze.com/api) to help you find TV shows and keep track of the ones you want to watch.

- **Search** any show by name and see poster, year, genres and rating
- **Show details:** summary, network, status, next episode, cast with photos, all episodes grouped by season
- **Tonight on TV:** the broadcast schedule for a country and date (US, UK, Germany, Portugal, France, Netherlands)
- **Watchlist:** save shows with one click; it's still there the next time you open the app

Live demo: <https://yarahalter.github.io/web-data-projects/tvmaze/>

## Data collection
All data comes from the TVmaze REST API (`https://api.tvmaze.com`). It is free, needs no API key and allows CORS, so the browser can call it directly with `fetch`.

| Feature | Endpoint |
|---------|----------|
| Search | `GET /search/shows?q=<query>` |
| Show details + cast + seasons + next episode | `GET /shows/<id>?embed[]=cast&embed[]=seasons&embed[]=nextepisode` |
| Episode list | `GET /shows/<id>/episodes` |
| TV schedule | `GET /schedule?country=<code>&date=<YYYY-MM-DD>` |

All calls go through one function in `api.js`. TVmaze allows about 20 requests per 10 seconds, so:
- every response is **cached** (in memory and in `sessionStorage`), so going back to a page doesn't call the API again;
- if the API answers **HTTP 429** (too many requests), the app waits 2 seconds and retries once;
- `embed[]` loads cast, seasons and next episode in **one** request instead of four.

## Data persistence
| What | Where | Why |
|------|-------|-----|
| **Watchlist** | `localStorage` key `watchlist` | Survives closing the browser. Stored as an object keyed by show ID (fast lookup, no duplicates) with name, image, year, genres, rating, status and the date it was added. Because these fields are saved, the watchlist page loads instantly without calling the API. |
| API responses | `sessionStorage` + memory | Short-lived cache for the current visit only; TVmaze data changes, so it is not kept permanently. |

No server or database: the watchlist is personal and only needed in one browser.

## User interaction
The app is one page with hash-based navigation (`#/`, `#/show/82`, `#/schedule`, `#/watchlist`), so the browser's back button and bookmarks work.

1. Type a show name (e.g. *Severance*) and press **Search**.
2. Click a poster to open the details. Open a season to see its episodes.
3. Click **+ Watchlist** on any card, detail page or schedule row. The counter in the menu updates.
4. **Tonight on TV**: choose a country and date to see what's airing.
5. **Watchlist**: see all saved shows; click **✓ On watchlist** to remove one.

## Setup
No installation and no dependencies.

- **Online:** open the live demo link above.
- **Locally:** download the repository and open `tvmaze/index.html` in a browser. (Or run `python3 -m http.server` in the `tvmaze` folder and open <http://localhost:8000>.)

Files: `index.html` (layout), `style.css`, `api.js` (API client with caching and retry), `app.js` (views, router, watchlist).

## Learning
- **What I learned:** how to work with a REST API from the browser: reading the documentation, choosing endpoints, using `embed` to combine data, and handling JSON with missing fields (many shows have no image, rating or network).
- **Challenge:** the TVmaze summaries contain HTML (`<p>`, `<b>`), and show names come from an external source. Putting them straight into the page with `innerHTML` would be a security risk (cross-site scripting).
- **How I approached it:** all external text goes through an `esc()` function before it is inserted, and summaries are converted to plain text first. A second challenge was the rate limit, which I solved with caching and one retry on HTTP 429.

## Limitations and assistance
- The watchlist lives only in one browser; it is not synced across devices and is lost if browser data is cleared.
- No "watched episodes" tracking, no pagination for very long episode lists, no streaming-service (web channel) schedule.
- The schedule only lists 6 countries.
- **Assistance:** built with help from the AI assistant Claude (Anthropic) for code structure, debugging and documentation. Data: TVmaze API (CC BY-SA). No external code libraries.
