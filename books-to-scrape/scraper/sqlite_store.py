"""
sqlite_store.py - local database for the scraper, no account needed.

Same four tables as the Supabase schema (categories, books, scrape_runs,
price_snapshots), so the local and the hosted version store the same thing.
SQLite is a single file (default: data/books.db). It is a generated file and
is therefore listed in .gitignore.

    python books_scraper.py --sqlite                 # scrape + save to data/books.db
    python books_scraper.py --from-json data/run_x.json --sqlite   # re-import a saved run
"""

import sqlite3
from pathlib import Path

SCHEMA = """
create table if not exists categories (
    id   integer primary key autoincrement,
    name text not null unique
);
create table if not exists books (
    id           integer primary key autoincrement,
    upc          text not null unique,
    title        text not null,
    category_id  integer references categories(id),
    rating       integer check (rating between 1 and 5),
    num_reviews  integer not null default 0,
    description  text,
    image_url    text,
    product_url  text,
    last_seen_at text
);
create table if not exists scrape_runs (
    id                text primary key,
    started_at        text not null,
    finished_at       text,
    status            text not null,
    books_scraped     integer not null default 0,
    pages_scraped     integer not null default 0,
    errors            integer not null default 0,
    simulated_changes integer not null default 0
);
create table if not exists price_snapshots (
    id           integer primary key autoincrement,
    book_id      integer not null references books(id) on delete cascade,
    run_id       text not null references scrape_runs(id) on delete cascade,
    price        real not null check (price >= 0),
    availability text,
    stock_count  integer not null default 0,
    is_simulated integer not null default 0,
    scraped_at   text not null,
    unique (book_id, run_id)
);
-- latest snapshot per book = what the analysis works with
create view if not exists latest_books as
select b.id as book_id, b.upc, b.title, c.name as category, b.rating, b.num_reviews,
       s.price, s.stock_count, s.price * s.stock_count as inventory_value
from books b
left join categories c on c.id = b.category_id
join price_snapshots s on s.book_id = b.id
where s.id = (select s2.id from price_snapshots s2 where s2.book_id = b.id
              order by s2.scraped_at desc, s2.id desc limit 1);

-- one row per category: size, price range, average rating, share of 5-star books
create view if not exists category_stats as
select category,
       count(*)                                  as books,
       round(avg(price), 2)                      as avg_price,
       min(price)                                as min_price,
       max(price)                                as max_price,
       round(avg(rating), 2)                     as avg_rating,
       round(avg(rating = 5) * 100, 1)           as five_star_pct,
       sum(stock_count)                          as total_stock,
       round(sum(inventory_value), 2)            as inventory_value
from latest_books
group by category;

-- one row per star rating: do better rated books cost more?
create view if not exists rating_summary as
select rating, count(*) as books, round(avg(price), 2) as avg_price
from latest_books
group by rating;

-- value score = stars per £10 of price (5 stars for £10 -> 5.0; 1 star for £50 -> 0.2)
create view if not exists value_picks as
select book_id, title, category, rating, price,
       round(rating / price * 10, 3) as value_score,
       rank() over (partition by category order by rating / price desc) as rank_in_category
from latest_books
where price > 0;
"""


def connect(path="data/books.db"):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(path)
    con.execute("pragma foreign_keys = on")
    con.executescript(SCHEMA)
    return con


def save_run(run, books, path="data/books.db"):
    """Insert one run. Books are upserted on UPC, so re-runs never create duplicates."""
    con = connect(path)
    with con:  # one transaction: either the whole run is saved or nothing
        for name in sorted({b["category"] for b in books if b["category"]}):
            con.execute("insert or ignore into categories(name) values (?)", (name,))
        cat_id = dict(con.execute("select name, id from categories").fetchall())

        for b in books:
            con.execute(
                """insert into books(upc, title, category_id, rating, num_reviews, description,
                                     image_url, product_url, last_seen_at)
                   values (?,?,?,?,?,?,?,?,?)
                   on conflict(upc) do update set
                       title=excluded.title, category_id=excluded.category_id, rating=excluded.rating,
                       num_reviews=excluded.num_reviews, description=excluded.description,
                       image_url=excluded.image_url, product_url=excluded.product_url,
                       last_seen_at=excluded.last_seen_at""",
                (b["upc"], b["title"], cat_id.get(b["category"]), b["rating"], b["num_reviews"],
                 b["description"], b["image_url"], b["product_url"], b.get("scraped_at")))
        book_id = dict(con.execute("select upc, id from books").fetchall())

        con.execute(
            """insert or replace into scrape_runs(id, started_at, finished_at, status, books_scraped,
                                                 pages_scraped, errors, simulated_changes)
               values (:id, :started_at, :finished_at, :status, :books_scraped,
                       :pages_scraped, :errors, :simulated_changes)""",
            {"finished_at": None, "books_scraped": 0, "pages_scraped": 0, "errors": 0,
             "simulated_changes": 0, **run})

        snaps = [(book_id[b["upc"]], run["id"], b["price"], b["availability"], b["stock_count"],
                  int(b.get("is_simulated", False)), b.get("scraped_at") or run["started_at"])
                 for b in books if b["upc"] in book_id and b["price"] is not None]
        con.executemany(
            """insert or ignore into price_snapshots(book_id, run_id, price, availability,
                                                     stock_count, is_simulated, scraped_at)
               values (?,?,?,?,?,?,?)""", snaps)
    con.close()
    print(f"SQLite: {len(book_id)} books, 1 run, {len(snaps)} snapshots -> {path}")
