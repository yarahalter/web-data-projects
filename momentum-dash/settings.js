// Settings panel (version 2): name, clock format, temperature unit, weather city,
// and which widgets are shown. Saved in chrome.storage under "settings".
async function initSettings() {
  const f = $("settings-form");

  $("settings-toggle").addEventListener("click", () => {
    const open = $("settings-panel").hidden;
    $("settings-panel").hidden = !open;
    $("settings-toggle").setAttribute("aria-expanded", String(open));
    if (open) fillForm();
  });

  function fillForm() {
    f.name.value = userName;
    f.clock.value = settings.clock24 ? "24" : "12";
    f.unit.value = settings.unit;
    f.city.value = settings.city?.name || "";
    f.showWeather.checked = settings.showWeather;
    f.showQuote.checked = settings.showQuote;
    f.showLinks.checked = settings.showLinks;
    $("settings-msg").textContent = "";
  }

  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    $("settings-msg").textContent = "Saving …";
    let city = settings.city;
    const cityText = f.city.value.trim();
    if (!cityText) city = null;
    else if (cityText !== settings.city?.name) {
      city = await findCity(cityText);
      if (!city) { $("settings-msg").textContent = `City “${cityText}” not found.`; return; }
    }
    settings = {
      clock24: f.clock.value === "24", unit: f.unit.value, city,
      showWeather: f.showWeather.checked, showQuote: f.showQuote.checked, showLinks: f.showLinks.checked
    };
    await store.set("settings", settings);
    const name = f.name.value.trim();
    if (name) { userName = name; await store.set("name", name); }
    $("settings-msg").textContent = "Saved.";
    // apply without reloading the page
    tick();
    initQuote();
    $("links").hidden = !settings.showLinks;
    initWeather();
  });

  $("settings-reset").addEventListener("click", async () => {
    if (!confirm("Delete all data of this page from this browser (name, focus and streak, to-dos, links, timer, settings, weather cache)?")) return;
    await store.remove(["name", "focus", "focusHistory", "todos", "links", "settings", "weather", "timer", "pomodoros"]);
    location.reload();
  });
}

// Open-Meteo geocoding: city name -> coordinates (free, no API key)
async function findCity(name) {
  try {
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=en&format=json`);
    const data = await res.json();
    const c = data.results?.[0];
    return c ? { name: c.name, country: c.country_code, latitude: c.latitude, longitude: c.longitude } : null;
  } catch { return null; }
}
