// ShowFinder - a small single-page app on top of the TVmaze API.
// Views: #/ (search), #/show/<id> (details), #/upnext, #/schedule, #/watchlist
const view = document.getElementById("view");

// ------------------------------------------------------------------ helpers
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// TVmaze summaries contain simple HTML (<p>, <b>, <i>); strip it to plain text.
// DOMParser builds an inert document: images do not load and event handlers never run
// (setting innerHTML on an element of the live page would run <img onerror=...>).
const plain = (html) => new DOMParser().parseFromString(html || "", "text/html").body.textContent || "";
// local date (not UTC), so "aired" and the schedule match the user's calendar day
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
// numbers from the API are forced to numbers before they go into HTML
const int = (v) => (Number.isInteger(Number(v)) ? Number(v) : "?");
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : "");
// image URLs must be https (TVmaze serves images from static.tvmaze.com)
const safeImg = (url) => (typeof url === "string" && /^https:\/\//.test(url) ? url : "");
const poster = (show) => safeImg(show.image?.medium);
const year = (d) => (d ? d.slice(0, 4) : "");

function card(show, extra = "") {
  const saved = watchlist.has(show.id);
  return `<article class="card">
    <a href="#/show/${int(show.id)}" class="poster">${poster(show)
      ? `<img src="${esc(poster(show))}" alt="" loading="lazy">`
      : `<span>${esc(show.name)}</span>`}</a>
    <div class="card-body">
      <h3><a href="#/show/${int(show.id)}">${esc(show.name)}</a></h3>
      <p class="meta">${esc(year(show.premiered))}${show.genres?.length ? " · " + esc(show.genres.slice(0, 2).join(", ")) : ""}</p>
      ${num(show.rating?.average) ? `<p class="rating">★ ${num(show.rating.average)}</p>` : ""}
      ${extra}
      <button class="wl-btn ${saved ? "on" : ""}" data-wl="${int(show.id)}">${saved ? "✓ On watchlist" : "+ Watchlist"}</button>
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
  if (location.hash === "#/upnext" && !on) renderUpNext();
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
    const aired = (episodes || []).filter(isAired);
    tracker.remember(show, aired.length);
    currentShow = { show, seasons };

    view.innerHTML = `
      <button class="back" type="button" data-back>← Back</button>
      <section class="detail">
        ${safeImg(show.image?.original) ? `<img class="big-poster" src="${esc(safeImg(show.image.original))}" alt="">` : ""}
        <div>
          <h1>${esc(show.name)}</h1>
          <p class="meta">${esc(year(show.premiered))}${show.ended ? "–" + esc(year(show.ended)) : ""} · ${esc(show.status)} · ${esc(show.network?.name || show.webChannel?.name || "")} · ${esc(show.language || "")}</p>
          <p class="tags">${(show.genres || []).map((g) => `<span>${esc(g)}</span>`).join("")}</p>
          ${num(show.rating?.average) ? `<p class="rating big">★ ${num(show.rating.average)} / 10</p>` : ""}
          <p class="summary">${esc(plain(show.summary))}</p>
          ${next ? `<p class="next">Next episode: <b>S${int(next.season)}E${int(next.number)} “${esc(next.name)}”</b> on ${esc(next.airdate)}</p>` : ""}
          <button class="wl-btn ${saved ? "on" : ""}" data-wl="${int(show.id)}">${saved ? "✓ On watchlist" : "+ Watchlist"}</button>
          ${show.officialSite && /^https?:\/\//.test(show.officialSite) ? `<a class="ext" href="${esc(show.officialSite)}" target="_blank" rel="noopener">Official site ↗</a>` : ""}
          <div id="show-progress">${progressBar(show.id)}</div>
        </div>
      </section>

      ${seasonChart(seasons)}

      ${cast.length ? `<h2>Cast</h2><div class="cast">${cast.slice(0, 12).map((c) => `
        <figure>${safeImg(c.person.image?.medium) ? `<img src="${esc(safeImg(c.person.image.medium))}" alt="" loading="lazy">` : `<div class="noimg"></div>`}
          <figcaption><b>${esc(c.person.name)}</b><span>${esc(c.character.name)}</span></figcaption></figure>`).join("")}</div>` : ""}

      <h2>Episodes <small>${(episodes || []).length} in ${seasons.size} seasons · tick what you have watched</small></h2>
      <div id="seasons">${seasonList(show.id, seasons)}</div>`;
  } catch (err) { failed(err); }
}

// ------------------------------------------------------------------ episode tracking (tracker.js)
let currentShow = null;
const isAired = (e) => e.airdate && e.airdate <= today();

function seasonList(showId, seasons) {
  // open the first season that still has unwatched aired episodes (or the last season)
  const list = [...seasons];
  const openSeason = (list.find(([, eps]) => eps.some((e) => isAired(e) && !tracker.isWatched(showId, e.id))) || list[list.length - 1] || [])[0];
  return list.map(([n, eps]) => {
    const aired = eps.filter(isAired);
    const done = aired.filter((e) => tracker.isWatched(showId, e.id)).length;
    return `<details ${n === openSeason ? "open" : ""} data-season="${int(n)}">
      <summary>Season ${int(n)} <small>${done} / ${aired.length} watched${eps.length > aired.length ? ` · ${eps.length - aired.length} upcoming` : ""}</small></summary>
      ${aired.length ? `<button class="wl-btn small season-btn" data-season-toggle="${int(n)}">${done === aired.length ? "Unmark season" : "Mark season as watched"}</button>` : ""}
      <ol class="episodes">${eps.map((e) => `<li class="${tracker.isWatched(showId, e.id) ? "seen" : ""}">
        <input type="checkbox" data-ep="${int(e.id)}" ${tracker.isWatched(showId, e.id) ? "checked" : ""} ${isAired(e) ? "" : "disabled"}
          aria-label="Watched: S${int(n)}E${int(e.number)} ${esc(e.name)}">
        <span class="ep">E${e.number == null ? "–" : int(e.number)}</span> ${esc(e.name)}
        ${num(e.rating?.average) ? `<span class="ep-rating">★ ${num(e.rating.average)}</span>` : ""}
        <time>${esc(e.airdate || "TBA")}</time></li>`).join("")}</ol>
    </details>`;
  }).join("");
}

function refreshProgress() {
  const { show, seasons } = currentShow;
  const open = [...document.querySelectorAll("#seasons details[open]")].map((d) => d.dataset.season);
  document.getElementById("seasons").innerHTML = seasonList(show.id, seasons);
  document.querySelectorAll("#seasons details").forEach((d) => { d.open = open.includes(d.dataset.season); });
  document.getElementById("show-progress").innerHTML = progressBar(show.id);
}

view.addEventListener("click", (e) => { if (e.target.closest("[data-back]")) history.back(); });

view.addEventListener("change", (e) => {
  const box = e.target.closest("[data-ep]");
  if (!box || !currentShow) return;
  tracker.set(currentShow.show.id, [Number(box.dataset.ep)], box.checked);
  refreshProgress();
});
view.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-season-toggle]");
  if (!btn || !currentShow) return;
  const { show, seasons } = currentShow;
  const aired = (seasons.get(Number(btn.dataset.seasonToggle)) || []).filter(isAired);
  const allDone = aired.every((ep) => tracker.isWatched(show.id, ep.id));
  tracker.set(show.id, aired.map((ep) => ep.id), !allDone);
  refreshProgress();
});

// average episode rating per season, as a small bar chart
function seasonChart(seasons) {
  const rows = [...seasons].map(([season, eps]) => {
    const n = int(season);
    const r = eps.map((e) => Number(e.rating?.average)).filter((x) => Number.isFinite(x) && x > 0);
    return { n, avg: r.length ? r.reduce((a, b) => a + b, 0) / r.length : null, count: r.length };
  }).filter((x) => x.avg !== null);
  if (rows.length < 2) return "";
  const best = rows.reduce((a, b) => (b.avg > a.avg ? b : a));
  const min = Math.max(0, Math.floor(Math.min(...rows.map((x) => x.avg))) - 1);
  return `<h2>Season ratings <small>average TVmaze rating of the episodes · best: season ${best.n} (${best.avg.toFixed(2)})</small></h2>
    <div class="season-chart" role="img" aria-label="Average episode rating per season">
      ${rows.map((x) => `<div class="sc-col ${x === best ? "best" : ""}" title="Season ${x.n}: ${x.avg.toFixed(2)} (${x.count} rated episodes)">
        <span class="sc-val">${x.avg.toFixed(1)}</span>
        <span class="sc-bar" style="height:${Math.max(4, ((x.avg - min) / (10 - min)) * 100)}%"></span>
        <span class="sc-label">S${x.n}</span></div>`).join("")}
    </div>`;
}

function groupBy(list, key) {
  const map = new Map();
  for (const item of list) { const k = key(item); if (!map.has(k)) map.set(k, []); map.get(k).push(item); }
  return map;
}

const COUNTRIES = { US: "United States", GB: "United Kingdom", DE: "Germany", PT: "Portugal", FR: "France", NL: "Netherlands" };

async function renderSchedule() {
  const params = new URLSearchParams(location.hash.split("?")[1] || "");
  // values from the URL are checked: only listed countries and a real YYYY-MM-DD date
  const country = COUNTRIES[params.get("c")] ? params.get("c") : "US";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.get("d") || "") ? params.get("d") : today();
  view.innerHTML = `
    <h1>Tonight on TV</h1>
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
        <td><a href="#/show/${int(e.show.id)}">${esc(e.show.name)}</a></td>
        <td>${e.season ? `S${int(e.season)}E${int(e.number)} ` : ""}${esc(e.name)}</td>
        <td>${esc(e.show.network?.name || "")}</td>
        <td><button class="wl-btn small ${watchlist.has(e.show.id) ? "on" : ""}" data-wl="${int(e.show.id)}">${watchlist.has(e.show.id) ? "✓ On watchlist" : "+ Watchlist"}</button></td>
      </tr>`).join("")}</tbody></table>`;
  } catch (err) { failed(err); }
}

function renderWatchlist() {
  const shows = watchlist.all();
  view.innerHTML = `<h1>My watchlist</h1>
    <div class="backup">
      <button class="wl-btn small" id="export-btn">Export backup (JSON)</button>
      <label class="wl-btn small">Import backup <input type="file" id="import-file" accept="application/json,.json" hidden></label>
      <span class="meta" id="backup-msg">Your watchlist and watched episodes are saved in this browser only.</span>
    </div>
    ${shows.length
    ? `<p class="count">${shows.length} shows</p><div class="grid">${shows.map((s) =>
        card(s, `${s.status ? `<p class="meta">${esc(s.status)}</p>` : ""}${progressBar(s.id)}`)).join("")}</div>`
    : `<p class="status">Your watchlist is empty. <a href="#/">Search for a show</a> and click “+ Watchlist”.</p>`}`;

  document.getElementById("export-btn").addEventListener("click", exportBackup);
  document.getElementById("import-file").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) { document.getElementById("backup-msg").textContent = "Import failed: the file is too big."; return; }
    try {
      const n = importBackup(await file.text());
      renderWatchlist();
      document.getElementById("backup-msg").textContent = `Imported ${n} shows.`;
    } catch (err) {
      document.getElementById("backup-msg").textContent = `Import failed: ${err.message}`;
    }
  });
}

// ------------------------------------------------------------------ up next: what to watch next on the watchlist
async function renderUpNext() {
  const shows = watchlist.all();
  view.innerHTML = `<h1>Up next</h1><p class="count">For every show on your watchlist: the next episode you have not watched yet, and when the next new episode airs.</p><div id="upnext"></div>`;
  const box = document.getElementById("upnext");
  if (!shows.length) { box.innerHTML = `<p class="status">Add shows to your watchlist first.</p>`; return; }
  box.innerHTML = `<p class="status">Checking ${shows.length} shows …</p>`;

  const rows = [];
  for (const s of shows) {           // one after the other, to stay below TVmaze's rate limit
    try {
      const [show, episodes] = await Promise.all([api.show(s.id), api.episodes(s.id)]);
      if (!show) continue;
      remember([show]);
      const aired = (episodes || []).filter(isAired);
      tracker.remember(show, aired.length);
      const nextToWatch = aired.find((e) => !tracker.isWatched(show.id, e.id));
      rows.push({ show, nextToWatch, nextAir: show._embedded?.nextepisode, left: aired.filter((e) => !tracker.isWatched(show.id, e.id)).length });
    } catch { rows.push({ show: s, error: true }); }
  }
  // shows with a new episode coming soon first, then the ones with most left to watch
  rows.sort((a, b) => (a.nextAir?.airdate || "9999").localeCompare(b.nextAir?.airdate || "9999") || b.left - a.left);
  box.innerHTML = `<table class="schedule upnext"><thead><tr><th>Show</th><th>Continue with</th><th>Left</th><th>New episode</th></tr></thead><tbody>
    ${rows.map((r) => `<tr>
      <td><a href="#/show/${int(r.show.id)}">${esc(r.show.name)}</a>${progressBar(r.show.id)}</td>
      <td>${r.error ? `<span class="status error">could not load</span>` : r.nextToWatch
        ? `S${int(r.nextToWatch.season)}E${int(r.nextToWatch.number)} ${esc(r.nextToWatch.name)}` : `<span class="meta">all caught up ✓</span>`}</td>
      <td>${r.error ? "" : r.left}</td>
      <td>${r.nextAir ? `<b>${esc(r.nextAir.airdate)}</b> <span class="meta">S${int(r.nextAir.season)}E${int(r.nextAir.number)}</span>` : `<span class="meta">${esc(r.show.status === "Ended" ? "show ended" : "not announced")}</span>`}</td>
    </tr>`).join("")}</tbody></table>`;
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
  if (path === "/upnext") { active("upnext"); return renderUpNext(); }
  if (path === "/watchlist") { active("watchlist"); return renderWatchlist(); }
  active("search");
  return renderSearch();
}

window.addEventListener("hashchange", () => { route(); window.scrollTo(0, 0); });
updateBadge();
route();
