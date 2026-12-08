"""Parsing tests: run against hand-written HTML, so they need no internet."""
from pathlib import Path

from bs4 import BeautifulSoup

from books_scraper import book_links, parse_book, simulate_changes

FIXTURES = Path(__file__).parent / "fixtures"
PAGE_URL = "https://books.toscrape.com/catalogue/page-1.html"
BOOK_URL = "https://books.toscrape.com/catalogue/test-book-one_1/index.html"


def soup(name):
    return BeautifulSoup((FIXTURES / name).read_text(encoding="utf-8"), "html.parser")


def test_book_links_are_absolute():
    links = book_links(soup("catalogue_page.html"), PAGE_URL)
    assert links == [
        "https://books.toscrape.com/catalogue/test-book-one_1/index.html",
        "https://books.toscrape.com/catalogue/test-book-two_2/index.html",
    ]


def test_parse_book_fields():
    book = parse_book(soup("book_page.html"), BOOK_URL)
    assert book["upc"] == "a897fe39b1053632"
    assert book["title"] == "Test Book One"
    assert book["category"] == "Poetry"          # third breadcrumb link
    assert book["rating"] == 4                   # "star-rating Four"
    assert book["price"] == 51.77                # "£" removed
    assert book["stock_count"] == 22             # "In stock (22 available)"
    assert book["availability"] == "In stock"
    assert book["num_reviews"] == 0
    assert book["description"].startswith("A short description")
    assert book["image_url"] == "https://books.toscrape.com/media/cache/aa/bb/cover.jpg"


def test_simulate_changes_marks_every_changed_price():
    books = [{"price": 10.0} for _ in range(200)]
    changed = simulate_changes(books, 0.5)
    flagged = [b for b in books if b["is_simulated"]]
    assert len(flagged) == changed
    assert all(b["price"] != 10.0 for b in flagged)
    assert all(b["price"] == 10.0 for b in books if not b["is_simulated"])


def test_broken_catalogue_page_is_skipped(monkeypatch):
    """A catalogue page that keeps failing is counted as an error; the run goes on."""
    import requests
    import books_scraper

    calls = []

    def fake_fetch(session, url, delay, retries=3):
        calls.append(url)
        if url.endswith("page-1.html"):
            raise requests.ConnectionError("simulated network error")
        return None  # page 2 = "past the last page"

    monkeypatch.setattr(books_scraper, "fetch", fake_fetch)
    books, errors, pages = books_scraper.scrape(delay=0)
    assert books == [] and errors == 1 and len(calls) == 2


def test_scraper_stops_when_every_page_fails(monkeypatch):
    """Site or network down: the scraper must stop, not loop forever (found in audit round 2)."""
    import requests
    import books_scraper

    calls = []

    def always_fails(session, url, delay, retries=3):
        calls.append(url)
        if len(calls) > 20:
            raise AssertionError("scraper does not stop")
        raise requests.ConnectionError("simulated outage")

    monkeypatch.setattr(books_scraper, "fetch", always_fails)
    books, errors, _ = books_scraper.scrape(delay=0)
    assert books == [] and errors == books_scraper.MAX_FAILED_PAGES == len(calls)
