// Momentum Dash replica - all logic for the new tab page.
const $ = (id) => document.getElementById(id);
const todayKey = () => new Date().toISOString().slice(0, 10); // "2026-11-20"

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
  $("clock").textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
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
  const cached = await store.get("weather", null);
  if (cached && Date.now() - cached.time < WEATHER_TTL) return renderWeather(cached);

  let coords;
  try { coords = await getPosition(); }
  catch { coords = { latitude: 38.72, longitude: -9.14, fallback: true }; } // Lisbon if location is denied

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.latitude}&longitude=${coords.longitude}&current=temperature_2m,weather_code&timezone=auto`;
    const data = await (await fetch(url)).json();
    const place = coords.fallback ? "Lisbon" : await placeName(coords);
    const weather = {
      time: Date.now(),
      temp: Math.round(data.current.temperature_2m),
      code: data.current.weather_code,
      place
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

async function placeName({ latitude, longitude }) {
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`;
    const d = await (await fetch(url)).json();
    return d.city || d.locality || "";
  } catch { return ""; }
}

function renderWeather(w) {
  $("w-icon").textContent = WMO[w.code] || "🌡️";
  $("w-temp").textContent = `${w.temp}°`;
  $("w-place").textContent = w.place;
}

// ------------------------------------------------------------------ quote of the day
function initQuote() {
  const day = Math.floor(Date.now() / 86400000);
  const [text, author] = QUOTES[day % QUOTES.length];
  $("quote-text").textContent = `“${text}”`;
  $("quote-author").textContent = author;
}

// ------------------------------------------------------------------ start
initBackground();
initName();
initFocus();
initTodos();
initWeather();
initQuote();
setInterval(tick, 1000);
