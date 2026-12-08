# Books to Scrape – Book Price Tracker & Insights

![Insights tab of the dashboard](screenshots/insights.png)

| Catalogue & prices | Book detail with price history |
|---|---|
| ![Catalogue](screenshots/catalogue.png) | ![Detail](screenshots/detail.png) |

Live dashboard: <https://yarahalter.github.io/web-data-projects/books-to-scrape/frontend/>

## Purpose
[books.toscrape.com](https://books.toscrape.com) is a sandbox shop made for scraping practice; it has no API.
This project:

1. **collects** all 1,000 books with a Python scraper,
2. **stores** them in a relational database: hosted **Supabase (PostgreSQL)** for the live dashboard, or a local **SQLite** file that needs no account,
3. **analyses** them in two ways:
   - **prices over time:** price history, price changes, inventory value, ABC analysis;
   - **the catalogue itself (new in version 2):** statistics per category, average price per star rating, the correlation between price and rating, price bands, and a "best value" ranking,
4. **presents** everything in a web dashboard (two tabs: *Catalogue & prices* and *Insights*) and as a Markdown/CSV report (`analyse.py`).

### What changed in version 2
Version 1 only answered *"how do prices change?"*. In version 2 we added different outputs, so the same data answers new questions:

| New | Where |
|---|---|
| Local SQLite database (`--sqlite`), re-import of saved runs (`--from-json`) | `scraper/sqlite_store.py`, `scraper/books_scraper.py` |
| Report with category statistics, price/rating correlation, price bands, value picks → `insights.md` + 2 CSV files | `scraper/analyse.py` |
| Analysis views in Supabase (`catalogue_summary`, `rating_summary`, `category_stats`, `value_picks`) | `database/002_insights.sql` |
| *Insights* tab in the dashboard (reads these views) and CSV export of the filtered list | `frontend/insights.js` |
| Automated tests that run without internet (parsing, database, report) | `tests/` |

## Data collection
`scraper/books_scraper.py` (Python, `requests` + `BeautifulSoup`):

1. Goes through the catalogue pages `catalogue/page-1.html` … `page-50.html`. It stops at the first 404 or at a page without books, and also if 3 catalogue pages in a row fail (site or network down).
2. On each page, collects the 20 links to the book detail pages.
3. Opens every detail page and extracts: **UPC** (unique product code), title, category (from the breadcrumb), star rating (CSS class `star-rating Three` → 3), price incl. tax, availability and stock count (`In stock (22 available)` → 22), number of reviews, description and image URL.

Being polite and robust: 0.5 s pause between requests, a custom User-Agent, 3 retries with backoff, and one broken page (catalogue or book page) does not stop the whole run: it is skipped and counted as an error in `scrape_runs.errors`.

Test in small steps: `--limit 5` (5 books) → `--pages 3` (60 books) → no flag (all 1,000).

The prices on books.toscrape.com never change. To show that the price history works, `--simulate-changes 0.2` moves about 20% of the prices by 3–15%. These rows are stored with `is_simulated = true` and labelled **Sim** in the dashboard.

## Data persistence
Three levels, each for a reason:

| Where | What | Why |
|---|---|---|
| `data/run_<id>.json` | the raw result of every run | a backup and for testing; can be loaded again with `--from-json`. Not in Git (generated). |
| `data/books.db` (SQLite) | the same 4 tables as Supabase plus analysis views | works offline, no account, one file. Used by `analyse.py`. Not in Git (generated). |
| Supabase (PostgreSQL) | the 4 tables, the views, row level security | hosted, so the public dashboard can read it from the browser. |

### Schema (`database/001_schema.sql` + `002_insights.sql`, same tables and views in `scraper/sqlite_store.py`)
```
categories (1) ──< books (1) ──< price_snapshots >── (1) scrape_runs
```
| Table | One row per | Why |
|---|---|---|
| `categories` | category (50) | no repeated text in `books` (normalisation) |
| `books` | book (1,000), unique `upc` | stable master data only |
| `scrape_runs` | scraper run | log: when data was collected and whether it worked |
| `price_snapshots` | book × run, unique (`book_id`, `run_id`) | the price history |

Design decisions:
- **Price and stock are not in `books`**, because they change. One snapshot per run keeps the full history instead of overwriting it.
- **UPC as natural key** (not title or URL). Books are *upserted* on UPC, so re-running the scraper never creates duplicates. The test `test_save_run_is_idempotent` checks this.
- **Views compute the analysis on read**, so results are never stored twice and always match the data:
  - Supabase: `book_overview`, `price_changes` (prices) and `catalogue_summary`, `rating_summary`, `category_stats`, `value_picks` (insights);
  - SQLite: `latest_books`, `category_stats`, `rating_summary`, `value_picks`.
- **Security:** row level security is on in Supabase. The publishable key in `frontend/app.js` can only **read** (it is meant to be public). Only the scraper, with the secret key from `scraper/.env`, can write. `.env` is in `.gitignore`; only `.env.example` with placeholders is committed.

Data in Supabase at the time of writing (December 2026): 1,000 books, 50 categories, 2 runs, 2,000 price snapshots.

Note: the column `scrape_runs.price_changes` exists in the schema but is not filled by the scraper (it stays 0); price changes are counted by the `price_changes` view instead.

## User interaction
**Dashboard** (link above, or open `frontend/index.html`):
- Top: key figures (books, categories, runs, prices up/down, inventory value) and the time of the last run.
- **Catalogue & prices** tab: ABC bar (click A, B or C to filter), search, filters (category, ABC class, price trend), sorting, cover gallery. **Download these books as CSV** exports exactly the filtered list. Click a book for its price chart, history table and description.
- **Insights** tab: average/median price, price ↔ rating correlation, average price per star rating, price bands, the top 10 value picks (click one to open it) and a sortable table of all categories (click a category to jump to its books).

**Command line:**
```bash
python books_scraper.py --limit 20 --sqlite   # scrape 20 books into data/books.db
python analyse.py                            # print the report, write reports/insights.md + CSVs
```

## Setup
Requirements: Python 3.10+ and a modern browser.

**1. Dashboard only:** open `frontend/index.html` in a browser (or the live link). It reads the live data from Supabase; nothing to install.

**2. Scraper with local database (no account needed):**
```bash
cd books-to-scrape/scraper
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt                       # requests, beautifulsoup4

python books_scraper.py --limit 5 --sqlite            # quick test: 5 books
python books_scraper.py --sqlite                      # all 1,000 books (about 10–15 minutes)
python analyse.py                                     # report in reports/
```

**3. Tests (no internet needed):**
```bash
cd books-to-scrape
pip install -r scraper/requirements-dev.txt           # requests, beautifulsoup4, pytest (or reuse the venv from step 2)
python -m pytest tests                                # 8 tests
```

**4. Your own Supabase project (optional):**
1. Create a project on [supabase.com](https://supabase.com), open **SQL Editor**, run `database/001_schema.sql` (it drops and recreates the tables), then `database/002_insights.sql` (the insight views).
2. Copy `scraper/.env.example` to `scraper/.env` and fill in the project URL and the **secret** key. Never commit `.env`.
3. `python books_scraper.py --supabase` (add `--simulate-changes 0.2` on a second run to see price changes).
4. In `frontend/app.js`, set `SUPABASE_URL` and `SUPABASE_KEY` (the **publishable** key) to your project.

## Learning
**What I learned**
- Scraping means reading HTML like a map: I look at the page in the browser's developer tools, find the CSS class that holds the data (for example `star-rating Three`) and turn it into a value (3). The site has no API, so this is the only way to get the data.
- A good database design separates data that stays the same (title, category) from data that changes (price, stock). That is why prices are in their own table `price_snapshots`, one row per book per run. Nothing is overwritten, so I keep the whole history.
- Calculations can live in the database as views. In version 2 I moved the Insights numbers (category statistics, price per star rating, value ranking) into four Supabase views. The dashboard now only shows what the database calculates.
- Tests save time. With hand-written HTML files I can test the scraper in under a second, without internet and without waiting 15 minutes for a full run.

**Starting over – my first idea was different.** My first version of this project worked in a completely different way. The scraper ran inside Supabase as an Edge Function written in TypeScript and read the pages with regular expressions. The website showed the books on a moving 3D bookshelf, added extra details (author, year, subjects) from the Open Library API, and visitors could recommend books, which were saved in the database. It looked nice, but in the end it mostly *showed* the books. While working on it I got more interested in what the data can tell me: how prices change, which books hold the most value, which categories are expensive. I liked these features so much that I decided to start again from scratch instead of adding them on top. I chose Python with `requests` and `BeautifulSoup`, because the parser is easier to read and to test on my own computer, and I designed the database around price history and analysis. The first version is not part of this repository; everything here was built new.

**Challenge 1 – the prices never change.** After my second run, all 1,000 prices were exactly the same, so my price history was empty. I could not change the website, so I added `--simulate-changes`. It changes some prices on purpose and marks them `is_simulated`. In the dashboard they have a *Sim* label, so nobody can mistake them for real data.

**Challenge 2 – an unexpected result.** I expected better-rated books to be more expensive. The Insights tab shows a correlation of 0.03, which means no relationship: a 1-star book costs about £35 on average, a 5-star book too. I kept the chart anyway, because "no relationship" is also a result. I also found two strange categories, *Default* and *Add a comment*. I checked the website: they really exist there, so I did not change the data but wrote it down.

**Challenge 3 – my own fix created a bug.** The audit told me that one broken catalogue page stopped the whole run, so I made the scraper skip it. In the second audit round it turned out that this could make the scraper run forever if the website is down. Now it stops after 3 failed pages in a row, and a test checks exactly this case. I learned that every fix needs to be checked again.

## Limitations and assistance
- Price changes in the database are **simulated** (see above); real prices are static.
- The scraper is started by hand; there is no schedule (cron, GitHub Actions).
- If the insight views are missing (own project without `002_insights.sql`), the dashboard calculates the same numbers in the browser instead and says so under the value list.
- Not stored: price excl. tax and tax (always equal / £0 on this site).
- Free Supabase projects pause after about a week without use. If the dashboard shows "Could not load data", the project has to be restored in the Supabase dashboard.
- Covers and book data belong to books.toscrape.com, a sandbox site for practice.
- **Assistance:** built with help from the AI assistant Claude (Anthropic) for code structure, the SQL, tests, debugging and documentation. Libraries: `requests`, `beautifulsoup4`, `pytest`. The screenshots are made by `tools/take_screenshots.py` (Playwright) in GitHub Actions. The audit (see [AUDIT.md](AUDIT.md)) was run with Claude; we reviewed the findings and decided which ones to fix.
