# Momentum Dash replica

![New tab page](screenshots/newtab.png)

| Links, to-dos and forecast | Settings |
|---|---|
| ![Panels](screenshots/panels.png) | ![Settings](screenshots/settings.png) |

## Purpose
Our own version of the [Momentum](https://momentumdash.com/) browser extension. It replaces Chrome's new tab page with a calm personal dashboard:

- large **clock** and a **greeting** ("Good evening, Yara.")
- **daily focus**: one main goal for today; it resets the next day
- **focus streak** *(new in version 2)*: how many days in a row the focus was ticked off
- **focus timer** *(new)*: 25 minutes focus, then 5 minutes break (Pomodoro); counts the finished sessions today
- **to-do list** in a panel (add, tick off, delete)
- **quick links** *(new)*: your own bookmarks, top left
- **weather** now, plus a **3-day forecast** on hover *(new)*
- **quote of the day** and a new **background photo** every day
- **settings** *(new)*: name, 12/24-hour clock, °C/°F, weather city, show/hide widgets, delete all data

In version 1 the "Not included" list named a settings page and a links panel as missing. Version 2 adds exactly these, and the timer and streak turn the page from "showing information" into a small productivity tool.

## Data collection
| Data | Source | How |
|---|---|---|
| Background photo + photographer | [Picsum Photos](https://picsum.photos) | `https://picsum.photos/seed/<date>/<w>/<h>`. The date is the seed, so the photo is the same all day. `/info` gives the author. No API key. |
| Weather now + 3-day forecast | [Open-Meteo](https://open-meteo.com) forecast API | `GET /v1/forecast?latitude…&current=temperature_2m,weather_code&daily=…&temperature_unit=…`. Free, no key. The WMO weather code is shown as an emoji. |
| City → coordinates | Open-Meteo geocoding API | when you type a city in the settings: `GET /v1/search?name=<city>&count=1` |
| Location (if no city is set) | browser Geolocation API | permission `geolocation` in `manifest.json`. Chrome may grant it to an installed extension without a prompt; if location is not available, Lisbon is used. Coordinates are rounded to 2 decimals (~1 km) before they are sent. |
| Quotes | local list in `quotes.js` | one per day, works offline |
| Name, focus, to-dos, links, settings | the user | typed into the page |

Version 2 no longer uses the BigDataCloud reverse-geocoding service; all weather data now comes from one provider (Open-Meteo).

**Privacy:** to get the weather, the rounded coordinates (or the city you typed) are sent to Open-Meteo; to get a photo of the right size, the screen size is sent to Picsum. Picsum also receives the date (used as the photo seed). Nothing else leaves the browser.

**Permissions** (`manifest.json`): `storage` to save your data, `geolocation` for local weather. No `host_permissions` are needed because Open-Meteo and Picsum allow cross-origin requests.

## Data persistence
Everything is stored in **`chrome.storage.local`** (the extension's own storage). Nothing is sent to a server of ours. If `newtab.html` is opened outside the extension, `storage.js` falls back to `localStorage`.

| Key | Content | Why |
|---|---|---|
| `name` | your name | asked on first start |
| `focus` | `{date, text, done}` | the date makes it reset every new day |
| `focusHistory` | `{"2026-12-08": true, …}` (the last 60 days on which the focus was done) | for the streak; only the date is kept, not the text |
| `todos` | `[{id, text, done}]` | survive closing the browser |
| `links` | `[{id, title, url}]` | only `http(s)` addresses are accepted |
| `timer` | `{mode, endsAt}` | the **end time** is stored, so the timer keeps going if you close the tab |
| `pomodoros` | `{date, count}` | finished focus sessions today |
| `settings` | `{clock24, unit, city, showWeather, showQuote, showLinks}`; `city` is `{name, country, latitude, longitude}` or `null` | your preferences |
| `weather` | `{key, time, temp, code, place, days}` | cache for 30 minutes so not every tab calls the API |

**Delete all my data** in the settings removes all of these keys (`chrome.storage.local.remove`).

## User interaction
1. Open a new tab. On first start, type your name and press Enter.
2. Type your main focus and press Enter. Tick it when done: the streak grows by one day.
3. **Start 25 min** starts the focus timer; after it, a 5-minute break starts automatically.
4. **Todo** (bottom right) opens the to-do list. **Links** (top left) opens your links; add one with an address and an optional name.
5. Hover the weather (top right) for the 3-day forecast.
6. **⚙ Settings** (bottom left): change name, clock format, unit, city, which widgets are shown, or delete all data.

## Setup
No dependencies, no build step, no API keys.

1. Download or clone this repository.
2. Open `chrome://extensions` in Chrome (or Edge/Brave) and switch on **Developer mode**.
3. Click **Load unpacked** and choose the `momentum-dash` folder.
4. Open a new tab. For local weather, allow location access if Chrome asks, or set a city in the settings (then your location is not used).

Without installing: open `newtab.html` directly in a browser (data is then kept in `localStorage`).

Files: `manifest.json` (Manifest V3), `newtab.html`, `style.css`, `app.js` (clock, focus, streak, to-dos, weather, quote), `links.js`, `timer.js`, `settings.js`, `storage.js`, `quotes.js`, `icons/`, `screenshots/`.

## Learning
**What I learned**
- How a Chrome extension works: `manifest.json` says which page replaces the new tab and which permissions are needed, and `chrome.storage` keeps the data in the browser.
- Data can "expire" by itself if I store the right thing. The daily focus stores its date, so it is automatically gone the next day. The timer stores its **end time** instead of the seconds left, so it keeps running correctly even if I close the tab and open a new one.
- Every external service can fail. That is why every part has a fallback: no location means Lisbon, no weather means the widget is hidden, and the quotes are stored in the extension itself.

**Challenge 1 – buttons that could not be clicked.** After I added the links panel, clicking on it did nothing. In the developer tools I saw that the big centre area (clock, greeting) is an invisible layer that covers the whole screen, including the corners. I made the empty parts of that layer let clicks through (`pointer-events: none`) and turned clicks back on for its content. This also fixed the weather forecast, which did not open on hover before.

**Challenge 2 – the order of the scripts.** After splitting the code into several files (`links.js`, `timer.js`, `settings.js`), the page showed the error "initLinks is not defined". `app.js` was loaded first and tried to start functions that did not exist yet. Now everything starts on `DOMContentLoaded`, when all files are loaded.

**Challenge 3 – privacy.** The audit pointed out that the exact position was sent to the weather service. I now round the coordinates to about 1 km, which is still exact enough for the weather. I also wrote in the README which data leaves the browser.

## Limitations and assistance
- No sync across devices (`chrome.storage.sync` is not used) and no choice of own photo.
- The timer only shows a change of the page title when a phase ends, no system notification. It switches from focus to break only while a new tab page is open; if none is open, the break starts when you open the next one.
- The 12-hour clock does not show AM/PM (like the original Momentum).
- With location access and no city set, the place is shown as "My location", not the city name.
- The quote list is small (14 quotes). Picsum photos are random stock photos.
- Only tested in Chromium-based browsers (Chrome, Edge).
- **Assistance:** built with help from the AI assistant Claude (Anthropic) for code structure, debugging, browser tests with mocked API data and documentation. APIs: Picsum Photos, Open-Meteo (forecast + geocoding). No external libraries. Screenshots made by `tools/take_screenshots.py` (Playwright) in GitHub Actions. The audit (see [AUDIT.md](AUDIT.md)) was run with Claude; we reviewed the findings and decided which ones to fix.
