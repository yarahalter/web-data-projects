"""
take_screenshots.py - makes the README screenshots of all three projects.

Runs in GitHub Actions (.github/workflows/screenshots.yml) because it needs
internet access to TVmaze, Supabase, Open-Meteo and Picsum. It serves the
repository on http://localhost:8000, opens each page in headless Chromium and
saves PNGs to <project>/screenshots/.

Demo data (name, focus, to-dos, links, watchlist, watched episodes) is written
into localStorage first, so the pages look like they are in use. No real
personal data is used.

Run locally:  pip install playwright && playwright install chromium
              python -m http.server 8000 &   (from the repository root)
              python tools/take_screenshots.py
"""
import json
from datetime import date, timedelta
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = "http://localhost:8000"
ROOT = Path(__file__).resolve().parent.parent
VIEW = {"width": 1366, "height": 860}


def out(project, name):
    folder = ROOT / project / "screenshots"
    folder.mkdir(exist_ok=True)
    return str(folder / name)


def seed(page, url, values):
    """Open the page once, write demo values to localStorage, reload."""
    page.goto(url)
    page.evaluate("v => { localStorage.clear(); for (const [k, x] of Object.entries(v)) localStorage.setItem(k, JSON.stringify(x)); }", values)
    page.reload()


def momentum(ctx):
    page = ctx.new_page()
    today = date.today()
    history = {str(today - timedelta(days=i)): True for i in range(4)}
    seed(page, f"{BASE}/momentum-dash/newtab.html", {
        "name": "Yara",
        "focus": {"date": str(today), "text": "Finish the web data projects", "done": True},
        "focusHistory": history,
        "todos": [{"id": 1, "text": "Run the audit again", "done": True},
                  {"id": 2, "text": "Update the README screenshots", "done": False},
                  {"id": 3, "text": "Send the repository link", "done": False}],
        "links": [{"id": 1, "title": "GitHub", "url": "https://github.com/"},
                  {"id": 2, "title": "TVmaze API", "url": "https://www.tvmaze.com/api"}],
        "pomodoros": {"date": str(today), "count": 3},
        "settings": {"clock24": True, "unit": "celsius", "city": {"name": "Lisbon", "latitude": 38.72, "longitude": -9.14},
                     "showQuote": True, "showWeather": True, "showLinks": True},
    })
    page.wait_for_timeout(4000)  # background photo + weather
    page.screenshot(path=out("momentum-dash", "newtab.png"))
    page.click("#todo-toggle")
    page.click("#links-toggle")
    page.hover("#weather")
    page.wait_for_timeout(500)
    page.screenshot(path=out("momentum-dash", "panels.png"))
    page.click("#links-toggle")
    page.click("#todo-toggle")
    page.click("#settings-toggle")
    page.wait_for_timeout(300)
    page.screenshot(path=out("momentum-dash", "settings.png"))


def books(ctx):
    page = ctx.new_page()
    page.goto(f"{BASE}/books-to-scrape/frontend/")
    page.wait_for_selector("#grid .book img")
    page.wait_for_timeout(2500)  # covers
    page.screenshot(path=out("books-to-scrape", "catalogue.png"))
    page.click("#tab-insights")
    page.wait_for_timeout(2500)
    page.screenshot(path=out("books-to-scrape", "insights.png"), full_page=True)
    page.click("#ins-value li")
    page.wait_for_selector("#detail .hist")
    page.wait_for_timeout(1500)
    page.screenshot(path=out("books-to-scrape", "detail.png"))


def tvmaze(ctx):
    page = ctx.new_page()
    url = f"{BASE}/tvmaze/index.html"
    seed(page, url, {})
    page.goto(f"{url}#/?q=severance")
    page.wait_for_selector(".card img")
    page.wait_for_timeout(2000)
    page.locator("[data-wl]").first.click()          # add the first result to the watchlist
    page.screenshot(path=out("tvmaze", "search.png"))

    page.goto(f"{url}#/show/2993")                   # Stranger Things
    page.wait_for_selector("#seasons")
    page.locator("[data-wl='2993']").first.click()
    for season in ("1", "2"):                        # mark two seasons as watched for the demo
        page.evaluate(f"document.querySelector('details[data-season=\"{season}\"]').open = true")
        page.click(f"[data-season-toggle='{season}']")
    page.wait_for_timeout(1500)
    page.screenshot(path=out("tvmaze", "show.png"), full_page=True)

    page.goto(f"{url}#/upnext")
    page.wait_for_selector(".upnext tbody tr")
    page.wait_for_timeout(1000)
    page.screenshot(path=out("tvmaze", "upnext.png"))


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        ctx = browser.new_context(viewport=VIEW, locale="en-GB", timezone_id="Europe/Lisbon",
                                  geolocation={"latitude": 38.72, "longitude": -9.14}, permissions=["geolocation"])
        for job in (momentum, books, tvmaze):
            try:
                job(ctx)
                print("ok", job.__name__)
            except Exception as err:  # one failing page must not stop the others
                print("FAILED", job.__name__, err)
        browser.close()
