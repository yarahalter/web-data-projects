# Momentum Dash replica

## Purpose
My own version of the [Momentum](https://momentumdash.com/) browser extension. It replaces Chrome's
new tab page with a calm personal dashboard:

- large **clock** and a **greeting** with your name ("Good evening, Yara.")
- **daily focus**: one main goal for today that you can tick off; it resets the next day
- **to-do list** in a small panel (add, tick off, delete)
- current **weather** for your location
- a **quote of the day**
- a new full-screen **background photo** every day

## Data collection
| Data | Source | How |
|------|--------|-----|
| Background photo + photographer | [Picsum Photos](https://picsum.photos) | `https://picsum.photos/seed/<date>/<w>/<h>`. The date is the seed, so the photo is the same all day and changes daily. `/info` gives the author. No API key. |
| Weather | [Open-Meteo](https://open-meteo.com) | `GET /v1/forecast?latitude=…&longitude=…&current=temperature_2m,weather_code`. Free, no API key. The WMO weather code is mapped to an emoji. |
| Location | Browser Geolocation API | Asks for permission once. If denied, Lisbon is used as fallback. |
| City name | BigDataCloud reverse-geocode (client endpoint) | Turns coordinates into a city name, no key needed. |
| Quotes | Local list in `quotes.js` | Short quotes from historical figures; one per day, chosen by day number. Works offline. |
| Name, focus, to-dos | The user | Typed into the page. |

## Data persistence
Everything is stored locally in **`chrome.storage.local`** (the extension's own storage). Nothing is sent to a server.

| Key | Content | Why |
|-----|---------|-----|
| `name` | the user's name | asked only on first start |
| `focus` | `{date, text, done}` | the date makes the focus reset automatically every new day |
| `todos` | list of `{id, text, done}` | to-dos survive closing the browser |
| `weather` | `{time, temp, code, place}` | cache for 30 minutes so not every new tab calls the API |

`storage.js` wraps the storage: if the page is opened outside the extension (for testing), it falls back to `localStorage`.

## User interaction
1. Open a new tab. On first start, type your name and press Enter.
2. Type your main focus for today and press Enter. Tick the box when it's done, or hover and click × to clear it.
3. Click **Todo** (bottom right) to open the list. Type and press Enter to add; tick to complete; hover and click × to delete.
4. Hover over the quote to see its author. Double-click the greeting to change your name.

## Setup
No dependencies, no build step.

1. Download or clone this repository.
2. Open `chrome://extensions` in Chrome and switch on **Developer mode** (top right).
3. Click **Load unpacked** and choose the `momentum-dash` folder.
4. Open a new tab. Allow location access if you want local weather.

To try it without installing, you can also open `newtab.html` directly in a browser (data is then kept in `localStorage`).

Files: `manifest.json` (extension config, Manifest V3), `newtab.html` (layout), `style.css`, `app.js` (all features), `storage.js` (storage wrapper), `quotes.js`, `icons/`.

## Learning
- **What I learned:** how a Chrome extension is put together (Manifest V3, `chrome_url_overrides`, permissions) and how to combine several free APIs without keys. I also learned to design data so it "expires" on its own: storing the date with the focus is simpler than a timer that deletes it.
- **Challenge:** the page has to work in different situations: as an extension, as a plain file, offline, or with location access denied. At first the page broke whenever one of these failed.
- **How I approached it:** every external part got its own fallback. Storage falls back to `localStorage`, the location to a default city, the weather widget hides itself if the API is unreachable, and the quotes are stored locally. The weather is cached for 30 minutes so opening many tabs doesn't spam the API.

## Limitations and assistance
- **Not included compared to the real Momentum:** links/bookmarks panel, search bar, settings page, sync across devices (`chrome.storage.sync`), choosing your own photo or quote.
- Weather shows only the current temperature, no forecast. The quote list is small (14 quotes).
- Picsum photos are random stock photos, not curated landscapes like Momentum's.
- **Assistance:** built with help from the AI assistant Claude (Anthropic) for code structure, debugging and documentation. APIs used: Picsum Photos, Open-Meteo, BigDataCloud. No external code libraries.
