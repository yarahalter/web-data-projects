// Episode tracker (version 2): which episodes the user has watched.
// Stored in localStorage under "watched":
//   { "<showId>": { "eps": [episodeId, ...], "total": <aired episodes>, "name": "..." } }
// "total" is remembered when the show page is opened, so the watchlist can show
// progress (e.g. 12 / 30) without calling the API again.
const tracker = {
  data: (() => { try { return JSON.parse(localStorage.getItem("watched")) || {}; } catch { return {}; } })(),

  save() { try { localStorage.setItem("watched", JSON.stringify(this.data)); } catch { /* storage blocked */ } },
  entry(showId) { return (this.data[showId] ||= { eps: [], total: 0, name: "" }); },

  isWatched(showId, epId) { return this.data[showId]?.eps.includes(epId) || false; },

  // set one or many episodes to watched / not watched
  set(showId, epIds, watched) {
    const e = this.entry(showId);
    const ids = new Set(e.eps);
    epIds.forEach((id) => (watched ? ids.add(id) : ids.delete(id)));
    e.eps = [...ids];
    this.save();
  },

  remember(show, airedCount) {
    const e = this.entry(show.id);
    e.total = airedCount;
    e.name = show.name;
    this.save();
  },

  progress(showId) {
    const e = this.data[showId];
    return e ? { done: e.eps.length, total: e.total } : { done: 0, total: 0 };
  }
};

// small progress bar used on the show page and on watchlist cards
function progressBar(showId) {
  const { done, total } = tracker.progress(showId);
  if (!total) return "";
  const pct = Math.min(100, Math.round((done / total) * 100));
  return `<div class="progress" title="${done} of ${total} aired episodes watched">
    <span class="progress-fill" style="width:${pct}%"></span></div>
    <p class="meta progress-text">${done} / ${total} watched · ${pct}%</p>`;
}

// ------------------------------------------------------------------ backup (export / import)
// localStorage is per browser, so a JSON backup lets the user move their data.
function exportBackup() {
  const backup = { app: "ShowFinder", version: 2, exportedAt: new Date().toISOString(), watchlist: watchlist.data, watched: tracker.data };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "showfinder-backup.json" });
  a.click();
  URL.revokeObjectURL(a.href);
}

// Validate before merging: the file comes from outside, so only known fields of the right type are taken.
const MAX_BACKUP_BYTES = 2_000_000;   // a real backup is a few KB; refuse anything huge
function importBackup(text) {
  if (text.length > MAX_BACKUP_BYTES) throw new Error("The file is too big for a ShowFinder backup.");
  const data = JSON.parse(text);
  if (data?.app !== "ShowFinder" || typeof data.watchlist !== "object" || typeof data.watched !== "object") {
    throw new Error("This is not a ShowFinder backup file.");
  }
  let shows = 0;
  for (const [id, s] of Object.entries(data.watchlist || {})) {
    if (!/^\d+$/.test(id) || typeof s?.name !== "string") continue;
    watchlist.data[id] = {
      id: Number(id), name: s.name.slice(0, 200),
      image: safeImg(s.image?.medium) ? { medium: safeImg(s.image.medium) } : null,      // https only
      premiered: /^\d{4}-\d{2}-\d{2}$/.test(s.premiered) ? s.premiered : null,
      genres: Array.isArray(s.genres) ? s.genres.slice(0, 10).map((g) => String(g).slice(0, 40)) : [],
      rating: { average: Number(s.rating?.average) || null },
      status: typeof s.status === "string" ? s.status.slice(0, 40) : "",
      addedAt: typeof s.addedAt === "string" ? s.addedAt.slice(0, 40) : new Date().toISOString()
    };
    shows++;
  }
  for (const [id, w] of Object.entries(data.watched || {})) {
    if (!/^\d+$/.test(id) || !Array.isArray(w?.eps)) continue;
    const e = tracker.entry(id);
    e.eps = [...new Set([...e.eps, ...w.eps.filter(Number.isInteger)])].slice(0, 5000);
    e.total = Math.min(5000, Math.max(e.total, Number(w.total) || 0));
    e.name = e.name || String(w.name || "").slice(0, 200);
  }
  try { localStorage.setItem("watchlist", JSON.stringify(watchlist.data)); } catch { /* storage blocked */ }
  tracker.save();
  updateBadge();
  return shows;
}
