// Insights tab: new questions about the catalogue.
// The numbers come from four views in Supabase (database/002_insights.sql):
//   catalogue_summary, rating_summary, category_stats, value_picks
// so the database does the analysis and the browser only shows it. Only the price
// bands are counted here, from the rows app.js already loaded. If the views are
// missing (e.g. own project without 002_insights.sql), the same numbers are
// calculated in the browser as a fallback. scraper/analyse.py makes the same
// report offline from SQLite.
// Uses the helpers $, esc, gbp, stars, api, safeUrl from app.js.

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// Pearson correlation, same formula as analyse.py
function correlation(xs, ys) {
  const n = xs.length;
  if (n < 2) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  let cov = 0, sx = 0, sy = 0;
  for (let i = 0; i < n; i++) { cov += (xs[i] - mx) * (ys[i] - my); sx += (xs[i] - mx) ** 2; sy += (ys[i] - my) ** 2; }
  return sx && sy ? cov / Math.sqrt(sx * sy) : null;
}
function describeCorr(r) {
  if (r === null) return "not enough data";
  const a = Math.abs(r);
  if (a < 0.1) return "no relationship";
  return `${a < 0.3 ? "a weak" : a < 0.5 ? "a moderate" : "a strong"} ${r > 0 ? "positive" : "negative"} relationship`;
}

const valueScore = (b) => (b.rating && b.current_price ? (b.rating / b.current_price) * 10 : 0);

function categoryStats(list) {
  const map = new Map();
  for (const b of list) {
    const c = map.get(b.category) || { category: b.category, books: 0, sum: 0, rating: 0, five: 0, stock: 0, min: Infinity, max: 0 };
    c.books++; c.sum += b.current_price; c.rating += b.rating || 0; c.five += b.rating === 5 ? 1 : 0;
    c.stock += b.stock_count || 0; c.min = Math.min(c.min, b.current_price); c.max = Math.max(c.max, b.current_price);
    map.set(b.category, c);
  }
  return [...map.values()].map((c) => ({ ...c, avg_price: c.sum / c.books, avg_rating: c.rating / c.books, five_pct: (c.five / c.books) * 100 }));
}

// horizontal bar chart as plain HTML (no library)
function bars(rows, fmt) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return `<div class="bars">${rows.map((r) => `
    <div class="bar-row"><span class="bar-label">${r.label}</span>
      <span class="bar-track"><span class="bar" style="width:${(r.value / max) * 100}%"></span></span>
      <span class="bar-value">${fmt(r)}</span></div>`).join("")}</div>`;
}

let catSort = { key: "books", dir: -1 };
let insights = null;   // results of the four views, loaded once

// load the views; fall back to calculating in the browser if they do not exist
async function loadInsights(list) {
  try {
    const [[summary], ratings, cats, top] = await Promise.all([
      api("catalogue_summary?select=*"),
      api("rating_summary?select=*&order=rating"),
      api("category_stats?select=*"),
      api("value_picks?select=book_id,title,category,rating,current_price,image_url,value_score&order=value_score.desc,title&limit=10")
    ]);
    return {
      source: "Supabase views",
      summary: { avg: +summary.avg_price, median: +summary.median_price, avgRating: +summary.avg_rating, corr: summary.price_rating_corr === null ? null : +summary.price_rating_corr },
      ratings: ratings.filter((x) => x.rating).map((x) => ({ rating: x.rating, avg: +x.avg_price, n: x.books })),
      cats: cats.map((c) => ({ category: c.category, books: c.books, avg_price: +c.avg_price, min: +c.min_price, max: +c.max_price,
        avg_rating: +c.avg_rating, five_pct: +c.five_star_pct, stock: c.total_stock })),
      top: top.map((b) => ({ ...b, current_price: +b.current_price, value_score: +b.value_score }))
    };
  } catch {
    const prices = list.map((b) => b.current_price);
    const rated = list.filter((b) => b.rating);
    return {
      source: "calculated in the browser",
      summary: { avg: prices.reduce((a, b) => a + b, 0) / prices.length, median: median(prices),
        avgRating: rated.reduce((a, b) => a + b.rating, 0) / rated.length,
        corr: correlation(rated.map((b) => b.current_price), rated.map((b) => b.rating)) },
      ratings: [1, 2, 3, 4, 5].map((s) => {
        const xs = list.filter((b) => b.rating === s).map((b) => b.current_price);
        return { rating: s, avg: xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0, n: xs.length };
      }),
      cats: categoryStats(list),
      top: [...list].sort((a, b) => valueScore(b) - valueScore(a) || a.title.localeCompare(b.title)).slice(0, 10)
        .map((b) => ({ ...b, value_score: valueScore(b) }))
    };
  }
}

async function renderInsights() {
  const list = books.filter((b) => b.current_price !== null);
  if (!list.length) return;
  if (!insights) {
    $("ins-corr").textContent = "Loading …";
    insights = await loadInsights(list);
  }
  const { summary, ratings, top, source } = insights;
  const prices = list.map((b) => b.current_price);
  const r = summary.corr;

  $("ins-stats").innerHTML = [
    ["Average price", gbp.format(summary.avg)],
    ["Median price", gbp.format(summary.median)],
    ["Cheapest", gbp.format(Math.min(...prices))],
    ["Most expensive", gbp.format(Math.max(...prices))],
    ["Average rating", summary.avgRating.toFixed(2) + " ★"],
    ["Price ↔ rating", r === null ? "–" : r.toFixed(3)]
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
  $("ins-source").textContent = `Source: ${source}.`;

  // average price per star rating
  const byRating = ratings.map((x) => ({ label: stars(x.rating), value: x.avg, n: x.n }));
  $("ins-corr").textContent = `Correlation between price and rating: ${r === null ? "–" : r.toFixed(3)}, ${describeCorr(r)}. ` +
    "Average price per star rating:";
  $("ins-rating").innerHTML = bars(byRating, (x) => `${gbp.format(x.value)} <small>(${x.n})</small>`);

  // price bands
  const bands = [[0, 20], [20, 30], [30, 40], [40, 50], [50, Infinity]].map(([lo, hi]) => ({
    label: hi === Infinity ? `£${lo}+` : `£${lo}–${hi}`,
    value: list.filter((b) => b.current_price >= lo && b.current_price < hi).length
  }));
  $("ins-bands").innerHTML = bars(bands, (x) => `${x.value} <small>(${Math.round((x.value / list.length) * 100)}%)</small>`);

  // top 10 value picks
  $("ins-value").innerHTML = top.map((b) => `
    <li class="book" data-id="${Number(b.book_id)}" tabindex="0">
      <img src="${esc(safeUrl(b.image_url))}" alt="" loading="lazy">
      <div><b>${esc(b.title)}</b><span class="meta">${esc(b.category)} · <span class="stars">${stars(b.rating)}</span> · ${gbp.format(b.current_price)}</span></div>
      <span class="score">${b.value_score.toFixed(2)}</span>
    </li>`).join("");

  renderCategoryTable();
}

function renderCategoryTable() {
  const cols = [["category", "Category"], ["books", "Books"], ["avg_price", "Avg price"], ["min", "Min"], ["max", "Max"],
    ["avg_rating", "Avg rating"], ["five_pct", "5-star"], ["stock", "Stock"]];
  const rows = [...insights.cats].sort((a, b) => {
    const x = a[catSort.key], y = b[catSort.key];
    return (typeof x === "string" ? x.localeCompare(y) : x - y) * catSort.dir;
  });
  $("ins-cats").innerHTML = `<thead><tr>${cols.map(([k, t]) =>
    `<th><button data-sort="${k}" aria-sort="${catSort.key === k ? (catSort.dir < 0 ? "descending" : "ascending") : "none"}">${t}${catSort.key === k ? (catSort.dir < 0 ? " ↓" : " ↑") : ""}</button></th>`).join("")}</tr></thead>
    <tbody>${rows.map((c) => `<tr>
      <td><button class="link-btn" data-cat="${esc(c.category)}">${esc(c.category)}</button></td><td>${Number(c.books)}</td>
      <td>${gbp.format(c.avg_price)}</td><td>${gbp.format(c.min)}</td><td>${gbp.format(c.max)}</td>
      <td>${c.avg_rating.toFixed(2)}</td><td>${Math.round(c.five_pct)}%</td><td>${Number(c.stock)}</td></tr>`).join("")}</tbody>`;
}

// ------------------------------------------------------------------ CSV export of the current filter
function toCsv(rows) {
  const cols = ["upc", "title", "category", "rating", "current_price", "last_price", "price_trend", "stock_count", "inventory_value", "abc_class"];
  const cell = (v) => { const s = String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [cols.join(","), ...rows.map((b) => cols.map((c) => cell(b[c])).join(","))].join("\n");
}
$("export").addEventListener("click", () => {
  const blob = new Blob([toCsv(filtered())], { type: "text/csv;charset=utf-8" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "books.csv" });
  a.click();
  URL.revokeObjectURL(a.href);
});

// ------------------------------------------------------------------ tabs + events
function showTab(name) {
  for (const t of ["catalogue", "insights"]) {
    $(`panel-${t}`).hidden = t !== name;
    $(`tab-${t}`).setAttribute("aria-selected", String(t === name));
  }
  if (name === "insights") renderInsights();
}
document.querySelector(".tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (b) showTab(b.dataset.tab); });
$("ins-cats").addEventListener("click", (e) => {
  const s = e.target.closest("[data-sort]");
  if (s) { catSort = { key: s.dataset.sort, dir: catSort.key === s.dataset.sort ? -catSort.dir : (s.dataset.sort === "category" ? 1 : -1) }; renderCategoryTable(); return; }
  const c = e.target.closest("[data-cat]");
  if (c) { $("filters").cat.value = c.dataset.cat; shown = PAGE; render(); showTab("catalogue"); }
});
$("ins-value").addEventListener("click", (e) => { const el = e.target.closest(".book"); if (el) openDetail(Number(el.dataset.id)); });
