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
The projects grew out of several attempts from class. Version 1 (the first nine commits, November 2026) brings
these attempts together in one repository, one project per commit. After that the work continued step by step:
the version 2 commits, the audits and the fixes (December 2026). In version 2 the projects were deliberately
extended so they produce new results:

| Project | Version 1 | Version 2 (added) |
|---|---|---|
| Momentum | clock, greeting, daily focus, to-dos, weather now, quote, daily photo | **focus streak**, **Pomodoro focus timer**, **quick links**, **3-day forecast**, **settings panel** (name, 12/24 h, °C/°F, city, show/hide, delete data) |
| Books to Scrape | Python scraper, Supabase, price history, ABC analysis, dashboard | **local SQLite option**, **insight views** (category stats, price vs rating, value ranking), **Insights tab**, **CSV export**, **Markdown/CSV report**, **offline tests** |
| TVmaze | search, show details, schedule, watchlist | **episode tracker with progress**, **season rating chart**, **Up next**, **JSON backup export/import** |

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
