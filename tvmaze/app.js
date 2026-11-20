// ShowFinder - a small single-page app on top of the TVmaze API.
// Views: #/ (search), #/show/<id> (details), #/schedule, #/watchlist
const view = document.getElementById("view");

// ------------------------------------------------------------------ helpers
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// TVmaze summaries contain simple HTML (<p>, <b>, <i>); strip it to plain text
const plain = (html) => { const d = document.createElement("div"); d.innerHTML = html || ""; return d.textContent; };
const today = () => new Date().toISOString().slice(0, 10);
const poster = (show) => show.image?.medium || "";
const year = (d) => (d ? d.slice(0, 4) : "");

function card(show, extra = "") {
  const saved = watchlist.has(show.id);
  return `<article class="card">
    <a href="#/show/${show.id}" class="poster">${poster(show)
      ? `<img src="${esc(poster(show))}" alt="" loading="lazy">`
      : `<span>${esc(show.name)}</span>`}</a>
    <div class="card-body">
      <h3><a href="#/show/${show.id}">${esc(show.name)}</a></h3>
      <p class="meta">${esc(year(show.premiered))}${show.genres?.length ? " · " + esc(show.genres.slice(0, 2).join(", ")) : ""}</p>
      ${show.rating?.average ? `<p class="rating">★ ${show.rating.average}</p>` : ""}
      ${extra}
      <button class="wl-btn ${saved ? "on" : ""}" data-wl="${show.id}">${saved ? "✓ On watchlist" : "+ Watchlist"}</button>
    </div>
  </article>`;
}

function loading(text = "Loading …") { view.innerHTML = `<p class="status">${esc(text)}</p>`; }
function failed(err) { view.innerHTML = `<p class="status error">Could not load data from TVmaze: ${esc(err.message)}</p>`; }

// ------------------------------------------------------------------ watchlist (localStorage)
// Stored as { id: {id, name, image, premiered, genres, rating, status, addedAt} }
const watchlist = {
  data: (() => { try { return JSON.parse(localStorage.getItem("watchlist")) || {}; } catch { return {}; } })(),
  has(id) { return id in this.data; },
  toggle(show) {
    if (this.has(show.id)) delete this.data[show.id];
    else this.data[show.id] = {
      id: show.id, name: show.name, image: show.image, premiered: show.premiered,
      genres: show.genres, rating: show.rating, status: show.status, addedAt: new Date().toISOString()
    };
    try { localStorage.setItem("watchlist", JSON.stringify(this.data)); } catch { /* storage blocked */ }
    updateBadge();
  },
  all() { return Object.values(this.data).sort((a, b) => a.name.localeCompare(b.name)); }
};
function updateBadge() { document.getElementById("wl-count").textContent = Object.keys(watchlist.data).length; }

// shows currently on screen, so a click on "+ Watchlist" can save the full object
const onScreen = new Map();
function remember(shows) { shows.forEach((s) => onScreen.set(s.id, s)); }

view.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-wl]");
  if (!btn) return;
  const id = Number(btn.dataset.wl);
  const show = onScreen.get(id) || watchlist.data[id];
  if (!show) return;
  watchlist.toggle(show);
  const on = watchlist.has(id);
  document.querySelectorAll(`[data-wl="${id}"]`).forEach((b) => {
    b.classList.toggle("on", on);
    b.textContent = on ? "✓ On watchlist" : "+ Watchlist";
  });
  if (location.hash === "#/watchlist" && !on) renderWatchlist();
});

// ------------------------------------------------------------------ views
async function renderSearch() {
  const q = new URLSearchParams(location.hash.split("?")[1] || "").get("q") || "";
  view.innerHTML = `
    <section class="hero">
      <h1>Find your next show</h1>
      <form id="search-form" role="search">
        <input id="q" name="q" type="search" placeholder="e.g. Dark, The Office, Severance" value="${esc(q)}" autofocus>
        <button>Search</button>
      </form>
    </section>
    <div id="results"></div>`;

  document.getElementById("search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const value = document.getElementById("q").value.trim();
    if (value) location.hash = `#/?q=${encodeURIComponent(value)}`;
  });

  if (!q) return;
  const box = document.getElementById("results");
  box.innerHTML = `<p class="status">Searching …</p>`;
  try {
    const hits = await api.search(q);
    const shows = hits.map((h) => h.show);
    remember(shows);
    box.innerHTML = shows.length
      ? `<p class="count">${shows.length} results for “${esc(q)}”</p><div class="grid">${shows.map((s) => card(s)).join("")}</div>`
      : `<p class="status">No shows found for “${esc(q)}”.</p>`;
  } catch (err) { box.innerHTML = `<p class="status error">${esc(err.message)}</p>`; }
}

async function renderShow(id) {
  loading();
  try {
    const [show, episodes] = await Promise.all([api.show(id), api.episodes(id)]);
    if (!show) { view.innerHTML = `<p class="status">Show not found.</p>`; return; }
    remember([show]);
    const cast = show._embedded?.cast || [];
    const next = show._embedded?.nextepisode;
    const seasons = groupBy(episodes || [], (e) => e.season);
    const saved = watchlist.has(show.id);

    view.innerHTML = `
      <a class="back" href="javascript:history.back()">← Back</a>
      <section class="detail">
        ${show.image?.original ? `<img class="big-poster" src="${esc(show.image.original)}" alt="">` : ""}
        <div>
          <h1>${esc(show.name)}</h1>
          <p class="meta">${esc(year(show.premiered))}${show.ended ? "–" + esc(year(show.ended)) : ""} · ${esc(show.status)} · ${esc(show.network?.name || show.webChannel?.name || "")} · ${esc(show.language || "")}</p>
          <p class="tags">${(show.genres || []).map((g) => `<span>${esc(g)}</span>`).join("")}</p>
          ${show.rating?.average ? `<p class="rating big">★ ${show.rating.average} / 10</p>` : ""}
          <p class="summary">${esc(plain(show.summary))}</p>
          ${next ? `<p class="next">Next episode: <b>S${next.season}E${next.number} “${esc(next.name)}”</b> on ${esc(next.airdate)}</p>` : ""}
          <button class="wl-btn ${saved ? "on" : ""}" data-wl="${show.id}">${saved ? "✓ On watchlist" : "+ Watchlist"}</button>
          ${show.officialSite ? `<a class="ext" href="${esc(show.officialSite)}" target="_blank" rel="noopener">Official site ↗</a>` : ""}
        </div>
      </section>

      ${cast.length ? `<h2>Cast</h2><div class="cast">${cast.slice(0, 12).map((c) => `
        <figure>${c.person.image ? `<img src="${esc(c.person.image.medium)}" alt="" loading="lazy">` : `<div class="noimg"></div>`}
          <figcaption><b>${esc(c.person.name)}</b><span>${esc(c.character.name)}</span></figcaption></figure>`).join("")}</div>` : ""}

      <h2>Episodes <small>${(episodes || []).length} in ${seasons.size} seasons</small></h2>
      ${[...seasons].map(([n, eps], i) => `
        <details ${i === seasons.size - 1 ? "open" : ""}>
          <summary>Season ${n} <small>${eps.length} episodes</small></summary>
          <ol class="episodes">${eps.map((e) => `<li><span class="ep">E${e.number ?? "–"}</span> ${esc(e.name)} <time>${esc(e.airdate || "")}</time></li>`).join("")}</ol>
        </details>`).join("")}`;
  } catch (err) { failed(err); }
}

function groupBy(list, key) {
  const map = new Map();
  for (const item of list) { const k = key(item); if (!map.has(k)) map.set(k, []); map.get(k).push(item); }
  return map;
}

const COUNTRIES = { US: "United States", GB: "United Kingdom", DE: "Germany", PT: "Portugal", FR: "France", NL: "Netherlands" };

async function renderSchedule() {
  const params = new URLSearchParams(location.hash.split("?")[1] || "");
  const country = params.get("c") || "US";
  const date = params.get("d") || today();
  view.innerHTML = `
    <h1>On TV</h1>
    <form class="filters" id="sched-form">
      <select name="c">${Object.entries(COUNTRIES).map(([k, v]) => `<option value="${k}" ${k === country ? "selected" : ""}>${v}</option>`).join("")}</select>
      <input type="date" name="d" value="${esc(date)}">
    </form>
    <div id="sched"><p class="status">Loading schedule …</p></div>`;

  document.getElementById("sched-form").addEventListener("change", (e) => {
    const f = e.currentTarget;
    location.hash = `#/schedule?c=${f.c.value}&d=${f.d.value}`;
  });

  try {
    const items = (await api.schedule(country, date)) || [];
    const box = document.getElementById("sched");
    if (!items.length) { box.innerHTML = `<p class="status">No broadcasts listed for this day.</p>`; return; }
    remember(items.map((e) => e.show));
    box.innerHTML = `<table class="schedule"><thead><tr><th>Time</th><th>Show</th><th>Episode</th><th>Channel</th><th></th></tr></thead><tbody>
      ${items.map((e) => `<tr>
        <td class="time">${esc(e.airtime || "–")}</td>
        <td><a href="#/show/${e.show.id}">${esc(e.show.name)}</a></td>
        <td>${e.season ? `S${e.season}E${e.number ?? "?"} ` : ""}${esc(e.name)}</td>
        <td>${esc(e.show.network?.name || "")}</td>
        <td><button class="wl-btn small ${watchlist.has(e.show.id) ? "on" : ""}" data-wl="${e.show.id}">${watchlist.has(e.show.id) ? "✓ On watchlist" : "+ Watchlist"}</button></td>
      </tr>`).join("")}</tbody></table>`;
  } catch (err) { failed(err); }
}

function renderWatchlist() {
  const shows = watchlist.all();
  view.innerHTML = `<h1>My watchlist</h1>${shows.length
    ? `<p class="count">${shows.length} shows · saved in this browser</p><div class="grid">${shows.map((s) => card(s, s.status ? `<p class="meta">${esc(s.status)}</p>` : "")).join("")}</div>`
    : `<p class="status">Your watchlist is empty. <a href="#/">Search for a show</a> and click “+ Watchlist”.</p>`}`;
}

// ------------------------------------------------------------------ router
function route() {
  const hash = location.hash || "#/";
  const path = hash.slice(1).split("?")[0];
  document.querySelectorAll("[data-nav]").forEach((a) => a.classList.remove("active"));
  const active = (name) => document.querySelector(`[data-nav="${name}"]`)?.classList.add("active");

  const showMatch = path.match(/^\/show\/(\d+)$/);
  if (showMatch) return renderShow(Number(showMatch[1]));
  if (path === "/schedule") { active("schedule"); return renderSchedule(); }
  if (path === "/watchlist") { active("watchlist"); return renderWatchlist(); }
  active("search");
  return renderSearch();
}

window.addEventListener("hashchange", () => { route(); window.scrollTo(0, 0); });
updateBadge();
route();
