# Web Data Projects

Three small projects about getting data from the web, storing it and showing it to a user:
one browser extension, one web scraper with a database, and one app on top of a public API.

| # | Project | What it is | Folder |
|---|---------|------------|--------|
| 1 | **Momentum Dash replica** | Chrome extension that replaces the new tab page: clock, greeting, daily focus, to-dos, weather, quote, daily photo | [`momentum-dash/`](momentum-dash/) |
| 2 | **Books to Scrape** | Python scraper for books.toscrape.com → Supabase (PostgreSQL) with price history and ABC analysis → web dashboard | [`books-to-scrape/`](books-to-scrape/) |
| 3 | **TVmaze API** | "ShowFinder" web app: search TV shows, see cast and episodes, tonight's TV schedule, personal watchlist | [`tvmaze/`](tvmaze/) |

Each folder has its own `README.md` with purpose, data collection, data persistence,
user interaction, setup, learning, and limitations / assistance.

## Live demos

- Books to Scrape dashboard: <https://yarahalter.github.io/web-data-projects/books-to-scrape/frontend/>
- TVmaze ShowFinder: <https://yarahalter.github.io/web-data-projects/tvmaze/>
- Momentum Dash is a browser extension, so it is installed locally (see its README).

## Repository structure

```
momentum-dash/      Chrome extension (Manifest V3, HTML/CSS/JS)
books-to-scrape/
  scraper/          Python scraper + Supabase upload
  database/         SQL schema (tables, views, row level security)
  frontend/         HTML/CSS/JS dashboard reading from Supabase
tvmaze/             HTML/CSS/JS single-page app using the TVmaze API
```

No build step and no frameworks: every frontend is plain HTML, CSS and JavaScript.
