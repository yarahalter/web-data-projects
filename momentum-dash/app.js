// Momentum Dash replica - all logic for the new tab page.
const $ = (id) => document.getElementById(id);
// local date (not UTC), so the focus resets at local midnight: "2026-12-08"
const todayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// ------------------------------------------------------------------ settings (version 2)
// Changed in the settings panel (settings.js). Defaults are used until the user saves.
const DEFAULT_SETTINGS = { clock24: true, unit: "celsius", city: null, showQuote: true, showWeather: true, showLinks: true };
let settings = { ...DEFAULT_SETTINGS };
async function loadSettings() { settings = { ...DEFAULT_SETTINGS, ...(await store.get("settings", {})) }; }

// ------------------------------------------------------------------ clock + greeting
let userName = "";

function partOfDay(hour) {
  if (hour < 5) return "night";
  if (hour < 12) return "morning";
  if (hour < 18) return "afternoon";
  return "evening";
}

function tick() {
  const now = new Date();
  $("clock").textContent = now.toLocaleTimeString(settings.clock24 ? "en-GB" : "en-US",
    { hour: settings.clock24 ? "2-digit" : "numeric", minute: "2-digit", hour12: !settings.clock24 }).replace(/\s?[AP]M$/i, "");
  if (userName) $("greeting").textContent = `Good ${partOfDay(now.getHours())}, ${userName}.`;
}

async function initName() {
  userName = await store.get("name", "");
  if (userName) { showMain(); return; }

  $("name-form").hidden = false;
  $("name-input").focus();
  $("name-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    userName = $("name-input").value.trim();
    if (!userName) return;
    await store.set("name", userName);
    $("name-form").hidden = true;
    showMain();
  });
}

function showMain() {
  $("focus-section").hidden = false;
  tick();
  // double-click the greeting to change your name
  $("greeting").title = "Double-click to change your name";
  $("greeting").addEventListener("dblclick", async () => {
    await store.set("name", "");
    location.reload();
  });
}

// ------------------------------------------------------------------ daily focus
// The focus is stored together with the date, so it resets every new day.
async function initFocus() {
  const saved = await store.get("focus", null);
  if (saved && saved.date === todayKey()) renderFocus(saved);

  $("focus-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = $("focus-input").value.trim();
    if (!text) return;
    const focus = { date: todayKey(), text, done: false };
    await store.set("focus", focus);
    renderFocus(focus);
  });

  $("focus-check").addEventListener("change", async () => {
    const focus = await store.get("focus");
    focus.done = $("focus-check").checked;
    await store.set("focus", focus);
    // remember finished days for the streak: { "2026-12-08": true, ... } (last 60 days only)
    const history = await store.get("focusHistory", {});
    if (focus.done) history[focus.date] = true; else delete history[focus.date];
    const keep = Object.keys(history).sort().slice(-60);
    await store.set("focusHistory", Object.fromEntries(keep.map((k) => [k, true])));
    renderFocus(focus);
  });

  $("focus-clear").addEventListener("click", async () => {
    await store.set("focus", null);
    $("focus-display").hidden = true;
    $("focus-form").hidden = false;
    $("focus-input").value = "";
    $("focus-input").focus();
  });
}

function renderFocus(focus) {
  $("focus-form").hidden = true;
  $("focus-display").hidden = false;
  $("focus-text").textContent = focus.text;
  $("focus-check").checked = focus.done;
  $("focus-display").classList.toggle("is-done", focus.done);
  renderStreak();
}

// streak = number of days in a row (ending today or yesterday) on which the focus was ticked off
function streakLength(history, today = new Date()) {
  const day = new Date(today);
  if (!history[todayKey(day)]) day.setDate(day.getDate() - 1); // today not done yet: count up to yesterday
  let n = 0;
  while (history[todayKey(day)]) { n++; day.setDate(day.getDate() - 1); }
  return n;
}
async function renderStreak() {
  const n = streakLength(await store.get("focusHistory", {}));
  $("streak").textContent = n ? `🔥 ${n}-day focus streak` : "";
}

// ------------------------------------------------------------------ to-dos
let todos = [];

async function initTodos() {
  todos = await store.get("todos", []);
  renderTodos();

  $("todo-toggle").addEventListener("click", () => {
    const open = $("todo-panel").hidden;
    $("todo-panel").hidden = !open;
    $("todo-toggle").setAttribute("aria-expanded", String(open));
    if (open) $("todo-input").focus();
  });

  $("todo-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = $("todo-input").value.trim();
    if (!text) return;
    todos.push({ id: Date.now(), text, done: false });
    $("todo-input").value = "";
    await saveTodos();
  });
}

async function saveTodos() {
  await store.set("todos", todos);
  renderTodos();
}

function renderTodos() {
  const list = $("todo-list");
  list.replaceChildren();
  for (const t of todos) {
    const li = document.createElement("li");
    li.className = t.done ? "done" : "";

    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = t.done;
    box.addEventListener("change", () => { t.done = box.checked; saveTodos(); });

    const label = document.createElement("span");
    label.textContent = t.text; // textContent: user text is never parsed as HTML

    const del = document.createElement("button");
    del.className = "icon-btn";
    del.textContent = "×";
    del.setAttribute("aria-label", "Delete todo");
    del.addEventListener("click", () => { todos = todos.filter((x) => x.id !== t.id); saveTodos(); });

    li.append(box, label, del);
    list.append(li);
  }
  $("todo-count").textContent = todos.filter((t) => !t.done).length;
}

// ------------------------------------------------------------------ background photo
// Picsum serves free photos without an API key. The seed is the date,
// so the picture changes once per day.
async function initBackground() {
  const seed = todayKey();
  const w = Math.min(window.screen.width * window.devicePixelRatio, 2560);
  const h = Math.min(window.screen.height * window.devicePixelRatio, 1600);
  const url = `https://picsum.photos/seed/${seed}/${Math.round(w)}/${Math.round(h)}`;

  const img = new Image();
  img.onload = () => { $("bg").style.backgroundImage = `url("${url}")`; $("bg").classList.add("loaded"); };
  img.src = url;

  // photographer name for the credit line
  try {
    const res = await fetch(`https://picsum.photos/seed/${seed}/info`);
    if (res.ok) {
      const info = await res.json();
      $("photo-credit").textContent = `Photo: ${info.author} · Picsum`;
    }
  } catch { /* offline: no credit line */ }
}

// ------------------------------------------------------------------ weather
// Open-Meteo is free and needs no API key. Results are cached for 30 minutes
// so we don't call the API on every new tab.
const WEATHER_TTL = 30 * 60 * 1000;
const WMO = { 0: "☀️", 1: "🌤️", 2: "⛅", 3: "☁️", 45: "🌫️", 48: "🌫️", 51: "🌦️", 53: "🌦️", 55: "🌦️",
  61: "🌧️", 63: "🌧️", 65: "🌧️", 71: "🌨️", 73: "🌨️", 75: "❄️", 80: "🌦️", 81: "🌧️", 82: "⛈️", 95: "⛈️", 96: "⛈️", 99: "⛈️" };

async function initWeather() {
  $("weather").hidden = !settings.showWeather;
  if (!settings.showWeather) return;
  // the cache is only valid for the same city and unit
  const cacheKey = `${settings.city?.name || "auto"}|${settings.unit}`;
  const cached = await store.get("weather", null);
  if (cached && cached.key === cacheKey && Date.now() - cached.time < WEATHER_TTL) return renderWeather(cached);

  // 1) city chosen in settings  2) browser location  3) Lisbon
  let coords, place;
  if (settings.city) {
    coords = settings.city; place = settings.city.name;
  } else {
    try {
      const pos = await getPosition();
      // rounded to 2 decimals (about 1 km): precise enough for weather, less precise than the exact position
      coords = { latitude: pos.latitude.toFixed(2), longitude: pos.longitude.toFixed(2) };
      place = "My location";
    }
    catch { coords = { latitude: 38.72, longitude: -9.14 }; place = "Lisbon"; }
  }

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.latitude}&longitude=${coords.longitude}` +
      `&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min` +
      `&forecast_days=4&temperature_unit=${settings.unit}&timezone=auto`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const weather = {
      key: cacheKey,
      time: Date.now(),
      temp: Math.round(data.current.temperature_2m),
      code: data.current.weather_code,
      place,
      // next 3 days (index 0 is today)
      days: data.daily.time.slice(1, 4).map((d, i) => ({
        date: d, code: data.daily.weather_code[i + 1],
        max: Math.round(data.daily.temperature_2m_max[i + 1]), min: Math.round(data.daily.temperature_2m_min[i + 1])
      }))
    };
    await store.set("weather", weather);
    renderWeather(weather);
  } catch {
    $("weather").hidden = true; // offline or API down: just hide the widget
  }
}

function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject();
    navigator.geolocation.getCurrentPosition((p) => resolve(p.coords), reject, { timeout: 8000, maximumAge: 3600000 });
  });
}

function renderWeather(w) {
  $("weather").hidden = false;
  $("w-icon").textContent = WMO[w.code] || "🌡️";
  $("w-temp").textContent = `${w.temp}°${settings.unit === "fahrenheit" ? "F" : ""}`;
  $("w-place").textContent = w.place;
  const fmt = new Intl.DateTimeFormat("en-GB", { weekday: "short" });
  $("forecast").replaceChildren(...(w.days || []).map((d) => {
    const li = document.createElement("li");
    li.textContent = `${fmt.format(new Date(d.date + "T12:00"))}  ${WMO[d.code] || "🌡️"}  ${d.max}° / ${d.min}°`;
    return li;
  }));
}

// ------------------------------------------------------------------ quote of the day
function initQuote() {
  $("quote").hidden = !settings.showQuote;
  // day number from the local date, so the quote changes at local midnight like the focus and photo
  const [y, m, d] = todayKey().split("-").map(Number);
  const day = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  const [text, author] = QUOTES[day % QUOTES.length];
  $("quote-text").textContent = `“${text}”`;
  $("quote-author").textContent = author;
}

// ------------------------------------------------------------------ start
// wait until links.js, timer.js and settings.js (loaded after this file) are ready
document.addEventListener("DOMContentLoaded", async () => {
  await loadSettings();
  initBackground();
  initName();
  initFocus();
  initTodos();
  initWeather();
  initQuote();
  initLinks();      // links.js
  initTimer();      // timer.js
  initSettings();   // settings.js
  setInterval(tick, 1000);
});
