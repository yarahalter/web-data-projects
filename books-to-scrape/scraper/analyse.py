#!/usr/bin/env python3
"""
analyse.py - turns the local SQLite database into a small report.

Version 1 of this project only tracked prices. This script answers new
questions about the catalogue, using the views in sqlite_store.py:

  * Which categories are biggest, most expensive and best rated?
  * Do better rated books cost more? (average price per star rating + correlation)
  * Which books are the best value? (value score = stars per £10)
  * How are prices distributed? (price bands)

Output (folder reports/, ignored by Git because it is generated):
  reports/insights.md         readable summary
  reports/category_stats.csv  one row per category
  reports/value_picks.csv     top 3 value books per category

Usage:
    python analyse.py                       # uses data/books.db
    python analyse.py --db other.db --out my_reports
"""

import argparse
import csv
import math
import sqlite3
from pathlib import Path

PRICE_BANDS = [(0, 20), (20, 30), (30, 40), (40, 50), (50, math.inf)]  # last band is open-ended


def query(con, sql, params=()):
    con.row_factory = sqlite3.Row
    return [dict(r) for r in con.execute(sql, params).fetchall()]


def correlation(xs, ys):
    """Pearson correlation, written out so it is clear what is computed."""
    n = len(xs)
    if n < 2:
        return None
    mx, my = sum(xs) / n, sum(ys) / n
    cov = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    sx = math.sqrt(sum((x - mx) ** 2 for x in xs))
    sy = math.sqrt(sum((y - my) ** 2 for y in ys))
    return cov / (sx * sy) if sx and sy else None


def describe_corr(r):
    if r is None:
        return "not enough data"
    size = abs(r)
    word = "no" if size < 0.1 else "a weak" if size < 0.3 else "a moderate" if size < 0.5 else "a strong"
    return f"{word} {'positive' if r > 0 else 'negative'} relationship" if word != "no" else "no relationship"


def build(con):
    books = query(con, "select * from latest_books")
    if not books:
        raise SystemExit("The database is empty. Run: python books_scraper.py --sqlite")
    cats = query(con, "select * from category_stats order by books desc, category")
    ratings = query(con, "select * from rating_summary order by rating")
    picks = query(con, "select * from value_picks where rank_in_category <= 3 order by category, rank_in_category")
    top_value = query(con, "select * from value_picks order by value_score desc, title limit 10")

    rated = [b for b in books if b["rating"] and b["price"] is not None]
    r = correlation([b["price"] for b in rated], [b["rating"] for b in rated])

    bands = []
    for lo, hi in PRICE_BANDS:
        n = sum(1 for b in books if lo <= b["price"] < hi)
        label = f"£{lo}+" if hi == math.inf else f"£{lo}-{hi}"
        bands.append({"band": label, "books": n, "share": n / len(books)})

    return {"books": books, "cats": cats, "ratings": ratings, "picks": picks,
            "top_value": top_value, "corr": r, "bands": bands}


def to_markdown(d):
    books = d["books"]
    prices = sorted(b["price"] for b in books)
    median = prices[len(prices) // 2] if len(prices) % 2 else (prices[len(prices) // 2 - 1] + prices[len(prices) // 2]) / 2
    lines = [
        "# Books to Scrape - catalogue insights", "",
        f"- Books analysed: **{len(books)}** in **{len(d['cats'])}** categories",
        f"- Average price: **£{sum(prices) / len(prices):.2f}**, median **£{median:.2f}**",
        f"- Price vs rating: correlation **{d['corr']:.3f}** -> {describe_corr(d['corr'])}"
        if d["corr"] is not None else "- Price vs rating: not enough data",
        "", "## Price bands", "", "| Band | Books | Share |", "|---|---:|---:|",
        *[f"| {b['band']} | {b['books']} | {b['share']:.0%} |" for b in d["bands"]],
        "", "## Average price per star rating", "", "| Rating | Books | Avg price |", "|---|---:|---:|",
        *[f"| {'★' * (x['rating'] or 0)} | {x['books']} | £{x['avg_price']:.2f} |" for x in d["ratings"]],
        "", "## Largest categories", "",
        "| Category | Books | Avg price | Avg rating | 5-star | Stock |", "|---|---:|---:|---:|---:|---:|",
        *[f"| {c['category']} | {c['books']} | £{c['avg_price']:.2f} | {c['avg_rating']:.2f} | "
          f"{c['five_star_pct']:.0f}% | {c['total_stock']} |" for c in d["cats"][:10]],
        "", "## Top 10 value picks (stars per £10)", "",
        "| Title | Category | Rating | Price | Score |", "|---|---|---|---:|---:|",
        *[f"| {p['title'][:60]} | {p['category']} | {'★' * p['rating']} | £{p['price']:.2f} | {p['value_score']:.2f} |"
          for p in d["top_value"]],
        "",
    ]
    return "\n".join(lines)


def write_csv(path, rows, fields):
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)


def main():
    p = argparse.ArgumentParser(description="Create a report from the local SQLite database")
    p.add_argument("--db", default="data/books.db")
    p.add_argument("--out", default="reports")
    args = p.parse_args()

    if not Path(args.db).exists():
        raise SystemExit(f"{args.db} not found. Run: python books_scraper.py --sqlite")
    con = sqlite3.connect(args.db)
    data = build(con)
    con.close()

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    (out / "insights.md").write_text(to_markdown(data), encoding="utf-8")
    write_csv(out / "category_stats.csv", data["cats"],
              ["category", "books", "avg_price", "min_price", "max_price", "avg_rating",
               "five_star_pct", "total_stock", "inventory_value"])
    write_csv(out / "value_picks.csv", data["picks"],
              ["category", "rank_in_category", "title", "rating", "price", "value_score"])
    print(to_markdown(data))
    print(f"Report written to {out}/insights.md, category_stats.csv, value_picks.csv")


if __name__ == "__main__":
    main()
