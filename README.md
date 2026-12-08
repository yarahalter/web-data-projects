# Web Data Projects

Three small projects about getting data from the web, storing it and showing it to a user:
a browser extension, a web scraper with a database, and an app on top of a public API.

| # | Project | What it is | Folder |
|---|---------|------------|--------|
| 1 | **Momentum Dash replica** | Chrome extension for the new tab page: clock, greeting, daily focus with streak, focus timer, to-dos, quick links, weather with forecast, quote, daily photo, settings | [`momentum-dash/`](momentum-dash/) |
| 2 | **Books to Scrape** | Python scraper for books.toscrape.com → Supabase (PostgreSQL) or local SQLite → dashboard with price history, ABC analysis and a new *Insights* tab, plus a Markdown/CSV report | [`books-to-scrape/`](books-to-scrape/) |
| 3 | **TVmaze API** | *ShowFinder*: search shows, track watched episodes, season ratings, "Up next" for your watchlist, TV schedule, JSON backup | [`tvmaze/`](tvmaze/) |

Every project folder has:
- `README.md` with purpose, data collection, data persistence, user interaction, setup, learning, and limitations / assistance, plus screenshots;
- `AUDIT.md` with the publication audit: what was checked, what was found, what was fixed, and what is still open.

## Live demos
- Books to Scrape dashboard: <https://yarahalter.github.io/web-data-projects/books-to-scrape/frontend/>
- TVmaze ShowFinder: <https://yarahalter.github.io/web-data-projects/tvmaze/>
- Momentum Dash is a browser extension, so it is installed locally (see [its README](momentum-dash/README.md#setup)).

## Version 1 and version 2
Version 1 stays unchanged in the Git history. The task was to **modify** the projects. This repository is the modified version: we kept the ideas that worked and
deliberately built different features, so the projects now produce different results:

| Project | Other version (not in this repository) | This repository (version 2) |
|---|---|---|
| Momentum | calendar from an `.ics` link, world clocks, top 3 priorities, RSS news brief, Wikimedia/Bing photo | daily focus **with streak**, **Pomodoro focus timer**, to-dos, **quick links**, weather **with 3-day forecast**, quote, Picsum photo, **settings panel** |
| Books to Scrape | Supabase Edge Function (TypeScript), 3D bookshelf, Open Library enrichment, visitor recommendations | Python scraper, **price history + ABC analysis**, **local SQLite option**, **catalogue insights** (category stats, price vs rating, value ranking), **CSV/Markdown report**, **offline tests** |
| TVmaze | search for shows and people, browse by region, calendar, watchlist | search, **episode tracker with progress**, **season rating chart**, **Up next**, schedule, watchlist with **JSON backup** |

The Git history shows the steps: version 1 (first nine commits), then the version 2 commits, the audits and the fixes.

## Repository structure
```
.gitignore          excludes secrets (.env), generated data (data/, reports/, *.db), caches, virtualenvs
.github/workflows/  screenshots.yml: makes the README screenshots in GitHub Actions
tools/              take_screenshots.py (Playwright script used by the workflow)
momentum-dash/      Chrome extension (Manifest V3, HTML/CSS/JS)
books-to-scrape/
  scraper/          Python scraper, SQLite storage, Supabase upload, analyse.py report
  database/         SQL schema for Supabase (tables, views, row level security)
  frontend/         HTML/CSS/JS dashboard reading from Supabase
  tests/            pytest tests with hand-written HTML fixtures (no internet needed)
tvmaze/             HTML/CSS/JS single-page app using the TVmaze API
```

No build step and no frameworks: every frontend is plain HTML, CSS and JavaScript. Only the scraper needs Python packages
(`requests`, `beautifulsoup4`; `pytest` for the tests).

## Quick start
```bash
git clone https://github.com/yarahalter/web-data-projects.git
cd web-data-projects
```
- **Momentum:** `chrome://extensions` → Developer mode → *Load unpacked* → choose `momentum-dash/`.
- **Books:** open `books-to-scrape/frontend/index.html`, or run the scraper (see [its README](books-to-scrape/README.md#setup)).
- **TVmaze:** open `tvmaze/index.html`.

## Secrets and audit
No secrets are in this repository. The only key in the code is the Supabase **publishable** key in
`books-to-scrape/frontend/app.js`, which is designed to be public: row level security only allows reading.
The scraper's secret key belongs in `books-to-scrape/scraper/.env`, which is ignored by Git; `.env.example` contains placeholders only.
The audit prompt from the submission guidelines was run on each project, the findings were fixed and the audit was repeated;
see the `AUDIT.md` file in each folder.

## Assistance
Built with help from the AI assistant Claude (Anthropic). Details are in the "Limitations and assistance" section of each README.

## License
Code: [MIT License](LICENSE). Data and images belong to their sources: books.toscrape.com (sandbox site for scraping practice),
TVmaze (CC BY-SA 4.0), Open-Meteo, Picsum Photos.
