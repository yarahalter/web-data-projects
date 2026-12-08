#!/usr/bin/env python3
"""
books_scraper.py - scraper for https://books.toscrape.com (a sandbox site made for scraping practice)

What it does
  1. Walks the catalogue pages and opens every book's detail page.
  2. Extracts UPC (stable ID), title, category, rating, price, stock, reviews, description, image.
  3. Saves each run locally (data/run_<id>.json) and stores it in a database:
       --sqlite   local SQLite file data/books.db (no account needed, see analyse.py)
       --supabase hosted PostgreSQL, used by the web dashboard
       categories       -> one row per category
       books            -> one row per book, upserted on UPC (no duplicates)
       scrape_runs      -> one row per run (the run log)
       price_snapshots  -> price + stock of every book in this run (the price history)

books.toscrape.com never changes its prices. To demonstrate the price history,
--simulate-changes 0.2 randomly moves ~20% of prices by 3-15%. Those snapshots
are stored with is_simulated = true, so fake data always stays recognisable.

Install:   pip install -r requirements.txt
Examples:
    python books_scraper.py --limit 5                 # quick test: 5 books, no upload
    python books_scraper.py --pages 3                 # first 3 catalogue pages (60 books)
    python books_scraper.py --sqlite                  # all 1000 books -> data/books.db
    python analyse.py                                 # report from data/books.db
    python books_scraper.py --supabase                # all 1000 books + upload
    python books_scraper.py --supabase --simulate-changes 0.2
"""

import argparse
import json
import os
import random
import re
import sys
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup

BASE_URL = "https://books.toscrape.com/"
CATALOGUE_PAGE = BASE_URL + "catalogue/page-{}.html"
HEADERS = {"User-Agent": "books-scraper-class-project/1.0 (educational use)"}
RATING_WORDS = {"One": 1, "Two": 2, "Three": 3, "Four": 4, "Five": 5}
MAX_FAILED_PAGES = 3  # stop after this many catalogue pages fail in a row (site or network down)


# --------------------------------------------------------------------------- fetching
def fetch(session, url, delay, retries=3):
    """GET a page and return BeautifulSoup, or None on 404. Retries with backoff."""
    for attempt in range(1, retries + 1):
        try:
            time.sleep(delay)  # be polite, even in a sandbox
            res = session.get(url, headers=HEADERS, timeout=20)
            if res.status_code == 404:
                return None
            res.raise_for_status()
            res.encoding = "utf-8"  # the site declares no charset; prices use "£"
            return BeautifulSoup(res.text, "html.parser")
        except requests.RequestException as err:
            if attempt == retries:
                raise
            print(f"  retry {attempt} for {url}: {err}", file=sys.stderr)
            time.sleep(2 * attempt)


# --------------------------------------------------------------------------- parsing
def book_links(page_soup, page_url):
    """All detail-page URLs on one catalogue page (20 per page)."""
    return [urljoin(page_url, a["href"]) for a in page_soup.select("article.product_pod h3 a")]


def parse_book(soup, url):
    """Extract one book from its detail page."""
    table = {row.th.get_text(strip=True): row.td.get_text(strip=True)
             for row in soup.select("table.table-striped tr")}

    price_text = table.get("Price (incl. tax)", "")
    price = float(re.sub(r"[^0-9.]", "", price_text)) if price_text else None

    availability = table.get("Availability", "")
    stock = re.search(r"\((\d+) available\)", availability)

    rating_tag = soup.select_one("p.star-rating")
    rating = next((RATING_WORDS[c] for c in rating_tag["class"] if c in RATING_WORDS), None) if rating_tag else None

    crumbs = soup.select("ul.breadcrumb li a")
    category = crumbs[2].get_text(strip=True) if len(crumbs) >= 3 else None

    desc_tag = soup.select_one("#product_description + p")
    img_tag = soup.select_one("#product_gallery img")

    return {
        "upc": table.get("UPC"),
        "title": soup.h1.get_text(strip=True),
        "category": category,
        "rating": rating,
        "price": price,
        "availability": "In stock" if "In stock" in availability else availability,
        "stock_count": int(stock.group(1)) if stock else 0,
        "num_reviews": int(table.get("Number of reviews", "0") or 0),
        "description": desc_tag.get_text(strip=True) if desc_tag else None,
        "image_url": urljoin(url, img_tag["src"]) if img_tag else None,
        "product_url": url,
    }


# --------------------------------------------------------------------------- scraping
def scrape(max_pages=None, limit=None, delay=0.5):
    session = requests.Session()
    books, errors, page = [], 0, 1
    failed_in_a_row = 0
    while True:
        if max_pages and page > max_pages:
            break
        page_url = CATALOGUE_PAGE.format(page)
        try:
            soup = fetch(session, page_url, delay)
        except requests.RequestException as err:  # a broken catalogue page is skipped, not fatal ...
            errors += 1
            failed_in_a_row += 1
            print(f"  error on {page_url}: {err}", file=sys.stderr)
            if failed_in_a_row >= MAX_FAILED_PAGES:   # ... but if the site is down, stop instead of looping forever
                print(f"  {MAX_FAILED_PAGES} catalogue pages failed in a row - stopping", file=sys.stderr)
                break
            page += 1
            continue
        failed_in_a_row = 0
        if soup is None:  # past the last page
            break
        links = book_links(soup, page_url)
        if not links:  # a page without books also means "past the last page"
            break
        for link in links:
            if limit and len(books) >= limit:
                return books, errors, page
            try:
                book = parse_book(fetch(session, link, delay), link)
                book["scraped_at"] = datetime.now(timezone.utc).isoformat()
                books.append(book)
                print(f"  {len(books):4d}  {book['upc']}  £{book['price']:6.2f}  {book['title'][:60]}")
            except Exception as err:  # one broken page must not stop the run
                errors += 1
                print(f"  error on {link}: {err}", file=sys.stderr)
        page += 1
    return books, errors, page - 1


def simulate_changes(books, share):
    """Move the price of ~share of the books by 3-15% up or down (demo only)."""
    changed = 0
    for b in books:
        b["is_simulated"] = False
        if b["price"] and random.random() < share:
            factor = 1 + random.choice([-1, 1]) * random.uniform(0.03, 0.15)
            b["price"] = round(b["price"] * factor, 2)
            b["is_simulated"] = True
            changed += 1
    return changed


# --------------------------------------------------------------------------- main
def main():
    p = argparse.ArgumentParser(description="Scrape books.toscrape.com")
    p.add_argument("--pages", type=int, help="only the first N catalogue pages")
    p.add_argument("--limit", type=int, help="stop after N books")
    p.add_argument("--delay", type=float, default=0.5, help="seconds between requests")
    p.add_argument("--simulate-changes", type=float, default=0.0, metavar="SHARE",
                   help="randomly change this share of prices (0-1), flagged as simulated")
    p.add_argument("--out", default="data", help="folder for the local JSON copy")
    p.add_argument("--supabase", action="store_true", help="upload the run to Supabase (needs .env)")
    p.add_argument("--sqlite", nargs="?", const="data/books.db", metavar="PATH",
                   help="save the run in a local SQLite database (default data/books.db)")
    p.add_argument("--from-json", metavar="FILE",
                   help="do not scrape: load a saved run_<id>.json and store it again")
    args = p.parse_args()

    if args.from_json:
        saved = json.loads(Path(args.from_json).read_text(encoding="utf-8"))
        store(saved["run"], saved["books"], args)
        return

    run = {
        "id": uuid.uuid4().hex[:12],
        "started_at": datetime.now(timezone.utc).isoformat(),
        "status": "running",
    }
    print(f"Run {run['id']} started")

    books, errors, pages = scrape(args.pages, args.limit, args.delay)
    simulated = simulate_changes(books, args.simulate_changes)

    run.update({
        "finished_at": datetime.now(timezone.utc).isoformat(),
        "status": "success" if books and not errors else ("partial" if books else "failed"),
        "books_scraped": len(books),
        "pages_scraped": pages,
        "errors": errors,
        "simulated_changes": simulated,
    })

    out_dir = Path(args.out)
    out_dir.mkdir(exist_ok=True)
    out_file = out_dir / f"run_{run['id']}.json"
    out_file.write_text(json.dumps({"run": run, "books": books}, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\n{len(books)} books, {errors} errors, {simulated} simulated changes -> {out_file}")

    store(run, books, args)


def store(run, books, args):
    """Write the run to the database(s) chosen on the command line."""
    if args.sqlite:
        from sqlite_store import save_run  # same folder, standard library only
        save_run(run, books, args.sqlite)
    if args.supabase:
        from supabase_upload import upload  # same folder
        upload(run, books)
    if not (args.sqlite or args.supabase):
        print("Tip: add --sqlite to store the run in a local database, then run analyse.py")


if __name__ == "__main__":
    main()
