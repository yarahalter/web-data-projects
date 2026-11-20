"""
supabase_upload.py - writes one scraper run into the Supabase database.

Uses the Supabase REST API (PostgREST) directly with `requests`, so no extra
SDK is needed. Needs a .env file next to this script (see .env.example):

    SUPABASE_URL=https://<project>.supabase.co
    SUPABASE_SECRET_KEY=sb_secret_...     # never commit, never use in the frontend

Order matters because of the foreign keys:
    categories -> books -> scrape_runs -> price_snapshots
"""

import os
from pathlib import Path

import requests


def load_env(path=Path(__file__).with_name(".env")):
    """Tiny .env reader (KEY=value lines), so python-dotenv is not required."""
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                key, value = line.split("=", 1)
                os.environ.setdefault(key.strip(), value.strip())
    url, key = os.environ.get("SUPABASE_URL"), os.environ.get("SUPABASE_SECRET_KEY")
    if not url or not key:
        raise SystemExit("SUPABASE_URL and SUPABASE_SECRET_KEY are missing - see .env.example")
    if key.startswith("sb_publishable"):
        raise SystemExit("That is the publishable (read-only) key. The scraper needs the secret key.")
    return url.rstrip("/"), key


class Rest:
    def __init__(self, url, key):
        self.base = f"{url}/rest/v1/"
        self.headers = {"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json"}

    def upsert(self, table, rows, on_conflict, returning=None, ignore_duplicates=False):
        """Insert rows; existing rows (same on_conflict key) are updated or skipped."""
        out = []
        for i in range(0, len(rows), 500):  # batches keep requests small
            prefer = ["resolution=ignore-duplicates" if ignore_duplicates else "resolution=merge-duplicates",
                      "return=representation" if returning else "return=minimal"]
            params = {"on_conflict": on_conflict}
            if returning:
                params["select"] = returning
            res = requests.post(self.base + table, json=rows[i:i + 500], params=params,
                                headers={**self.headers, "Prefer": ",".join(prefer)}, timeout=60)
            if not res.ok:
                raise SystemExit(f"Supabase error on {table}: HTTP {res.status_code} {res.text[:300]}")
            if returning:
                out += res.json()
        return out


def upload(run, books):
    db = Rest(*load_env())

    # 1) categories -> {name: id}
    names = sorted({b["category"] for b in books if b["category"]})
    cats = db.upsert("categories", [{"name": n} for n in names], "name", returning="id,name")
    cat_id = {c["name"]: c["id"] for c in cats}

    # 2) books (master data, keyed by UPC) -> {upc: id}
    rows = [{
        "upc": b["upc"], "title": b["title"], "category_id": cat_id.get(b["category"]),
        "rating": b["rating"], "num_reviews": b["num_reviews"], "description": b["description"],
        "image_url": b["image_url"], "product_url": b["product_url"], "last_seen_at": b["scraped_at"],
    } for b in books]
    book_id = {r["upc"]: r["id"] for r in db.upsert("books", rows, "upc", returning="id,upc")}

    # 3) the run itself (price_changes is counted afterwards by the book_overview view)
    db.upsert("scrape_runs", [run], "id")

    # 4) price snapshots = the history. One row per book per run.
    snaps = [{
        "book_id": book_id[b["upc"]], "run_id": run["id"], "price": b["price"],
        "availability": b["availability"], "stock_count": b["stock_count"],
        "is_simulated": b.get("is_simulated", False), "scraped_at": b["scraped_at"],
    } for b in books if b["upc"] in book_id and b["price"] is not None]
    db.upsert("price_snapshots", snaps, "book_id,run_id", ignore_duplicates=True)

    print(f"Supabase: {len(cat_id)} categories, {len(book_id)} books, 1 run, {len(snaps)} snapshots uploaded")
