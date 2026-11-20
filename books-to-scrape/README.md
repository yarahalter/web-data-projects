# Books to Scrape – Book Price Tracker

## Purpose
[books.toscrape.com](https://books.toscrape.com) is a sandbox shop made for scraping practice; it has no API.
This project:

1. **collects** all 1,000 books with a Python scraper,
2. **stores** them in a relational database (Supabase / PostgreSQL) with a full **price history**,
3. **analyses** them (price changes, inventory value, **ABC analysis**), and
4. **presents** everything in a web dashboard with search, filters, cover gallery and a price chart per book.

Live dashboard: <https://yarahalter.github.io/web-data-projects/books-to-scrape/frontend/>

## Data collection
`scraper/books_scraper.py` (Python, `requests` + `BeautifulSoup`):

1. Goes through the catalogue pages `catalogue/page-1.html` … `page-50.html` (stops at the first 404).
2. On each page, collects the 20 links to the book detail pages.
3. Opens every detail page and extracts: **UPC** (unique product code), title, category (from the breadcrumb), star rating (CSS class `star-rating Three` → 3), price incl. tax, availability and stock count (`In stock (22 available)` → 22), number of reviews, description and image URL.

Being polite and robust: 0.5 s pause between requests, a custom User-Agent, 3 retries with backoff, and one broken page does not stop the whole run (it is counted as an error).

Test in small steps: `--limit 5` (5 books) → `--pages 3` (60 books) → no flag (all 1,000).

## Data persistence
Two levels:
- **Local:** every run is saved as `data/run_<id>.json` (useful for testing, not committed to Git).
- **Database:** with `--supabase` the run is uploaded to **Supabase** (hosted PostgreSQL) through its REST API.

### Schema (`database/schema.sql`)
```
categories (1) ──< books (1) ──< price_snapshots >── (1) scrape_runs
```
| Table | One row per | Key columns | Why |
|-------|-------------|-------------|-----|
| `categories` | category (50) | `name` unique | no repeated text in `books` (normalisation) |
| `books` | book (1,000) | `upc` unique, `category_id` → categories | stable **master data** only |
| `scrape_runs` | scraper run | `id`, start/end, status, counts | log of every run, to see when data was collected and if it worked |
| `price_snapshots` | book × run | `book_id`, `run_id`, `price`, `stock_count`, `is_simulated`; unique (`book_id`, `run_id`) | the **price history** |

Design decisions:
- **Price and stock are not in `books`**, because they change over time. Storing them per run in `price_snapshots` keeps the full history instead of overwriting it.
- **UPC as natural key** (not title or URL, which can change). Books are *upserted* on UPC, so re-running the scraper never creates duplicates.
- **Views compute the analysis** when it is read, so it is always up to date and never stored twice:
  - `book_overview`: current price, last price, change in £ and %, trend (`up`/`down`/`same`/`new`), inventory value (price × stock) and **ABC class** (A = books making up the first 80% of total inventory value, B = next 15%, C = last 5%).
  - `price_changes`: only snapshots where the price differs from the one before.
- **Security:** Row Level Security is on. The public (publishable) key used by the website can only **read**. Only the scraper, with the secret key from `.env`, can write. `.env` is in `.gitignore`.

Current data: 1,000 books, 50 categories, 2 runs, 2,000 price snapshots.

## User interaction
Open the dashboard (link above, or `frontend/index.html`):
- Top: key figures (books, categories, runs, price up/down, total inventory value) and the time of the last run.
- **ABC analysis bar**: click A, B or C to filter.
- **Filters**: search by title, category, ABC class, price trend; sort by value, price, biggest change, rating or title.
- **Cover gallery**: price, previous price (struck through), trend in %. Simulated changes are marked **Sim**.
- **Click a book** for details: price chart over all runs, history table, stock, inventory value, description and a link to the original page.

## Setup
**Dashboard only:** open `frontend/index.html` in a browser. It reads live data from Supabase; nothing to install.

**Scraper:**
```bash
cd books-to-scrape/scraper
pip install -r requirements.txt                      # requests, beautifulsoup4

python books_scraper.py --limit 5                    # test: 5 books, saved to data/
python books_scraper.py                              # all 1,000 books (about 10–15 minutes)
```
**Upload to your own Supabase project:**
1. Create a project on [supabase.com](https://supabase.com), open **SQL Editor**, paste `database/schema.sql` and run it.
2. Copy `scraper/.env.example` to `scraper/.env` and fill in the Project URL and the **secret** key (Project Settings → API Keys).
3. `python books_scraper.py --supabase`
4. To demo the price history: `python books_scraper.py --supabase --simulate-changes 0.2`
5. In `frontend/app.js`, set `SUPABASE_URL` and `SUPABASE_KEY` (the **publishable** key) to your project.

## Learning
- **What I learned:** how to scrape a site that has no API (HTML structure, CSS selectors, pagination, polite request rates) and above all how to design a database schema: separating master data (books) from data that changes over time (price snapshots), using natural keys and upserts, and computing analysis in views instead of storing it.
- **Challenge:** prices on books.toscrape.com **never change**. My second real run confirmed it: all 1,000 prices were identical, so the price history table was correct but always empty of changes, and the dashboard had nothing to show.
- **How I approached it:** I added `--simulate-changes`, which randomly moves a share of prices by 3–15%. Every simulated snapshot is stored with `is_simulated = true` and shown with a "Sim" label, so fake data can never be mistaken for real data. The second run in the database used this with ~20% (213 books).

## Limitations and assistance
- Price changes in the database are **simulated** (see above); real prices are static.
- The scraper runs manually; there is no scheduled job (e.g. cron or GitHub Actions).
- The site's "Price (excl. tax)" and "Tax" fields are not stored (tax is always £0).
- Free Supabase projects pause after about a week without use. If the dashboard shows "Could not load data", the project has to be restored in the Supabase dashboard.
- **Assistance:** built with help from the AI assistant Claude (Anthropic) for code structure, the SQL schema, debugging and documentation. Libraries: `requests`, `beautifulsoup4`. Hosting: Supabase. Book data and cover images: books.toscrape.com (sandbox site for scraping practice).
