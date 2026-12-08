"""Database and report tests on a temporary SQLite file."""
import sqlite3

import analyse
from sqlite_store import save_run

RUN = {"id": "testrun00001", "started_at": "2026-12-01T10:00:00+00:00", "status": "success"}


def book(upc, title, category, rating, price, stock=5):
    return {"upc": upc, "title": title, "category": category, "rating": rating, "price": price,
            "availability": "In stock", "stock_count": stock, "num_reviews": 0, "description": None,
            "image_url": None, "product_url": None, "scraped_at": "2026-12-01T10:00:00+00:00"}


BOOKS = [
    book("u1", "Cheap and great", "Poetry", 5, 10.00),
    book("u2", "Expensive and bad", "Poetry", 1, 50.00),
    book("u3", "Middle", "Travel", 3, 30.00, stock=2),
]


def test_save_run_is_idempotent(tmp_path):
    db = tmp_path / "books.db"
    save_run(RUN, BOOKS, db)
    save_run(RUN, BOOKS, db)  # same run again: no duplicates
    con = sqlite3.connect(db)
    assert con.execute("select count(*) from books").fetchone()[0] == 3
    assert con.execute("select count(*) from price_snapshots").fetchone()[0] == 3
    assert con.execute("select count(*) from categories").fetchone()[0] == 2


def test_views_and_report(tmp_path):
    db = tmp_path / "books.db"
    save_run(RUN, BOOKS, db)
    con = sqlite3.connect(db)
    data = analyse.build(con)

    poetry = next(c for c in data["cats"] if c["category"] == "Poetry")
    assert poetry["books"] == 2 and poetry["avg_price"] == 30.0 and poetry["five_star_pct"] == 50.0

    best = data["top_value"][0]
    assert best["title"] == "Cheap and great" and best["value_score"] == 5.0  # 5 stars / £10 * 10

    assert data["corr"] < -0.9  # in this sample, expensive books are rated worse
    md = analyse.to_markdown(data)
    assert "Top 10 value picks" in md and "Cheap and great" in md


def test_correlation_helper():
    assert abs(analyse.correlation([1, 2, 3], [2, 4, 6]) - 1.0) < 1e-9
    assert analyse.correlation([1], [1]) is None
    assert analyse.describe_corr(0.02) == "no relationship"
