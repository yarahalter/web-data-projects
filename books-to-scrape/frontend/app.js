// Book Price Tracker frontend - reads directly from the Supabase REST API.
// The publishable key is public on purpose: Row Level Security only allows SELECT.
const SUPABASE_URL = "https://neogsuihjaxcxevqkioy.supabase.co";
const SUPABASE_KEY = "sb_publishable_BipzMkF7LuCK7TOoztjVkQ_Xd8TnuZg";
const PAGE = 48;

const $ = (id) => document.getElementById(id);
// image and page links from the database must be web addresses (http/https)
const safeUrl = (u) => (typeof u === "string" && /^https?:\/\//.test(u) ? u : "");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });
const gbp0 = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });
const num = (v) => (v === null || v === undefined ? null : Number(v));
const stars = (r) => (r ? "★".repeat(r) + "☆".repeat(5 - r) : "");

async function api(path) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: SUPABASE_KEY } });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 160)}`);
  return res.json();
}
// PostgREST returns max 1000 rows per request, so page through with limit/offset
async function loadAll(path) {
  let out = [];
  for (let offset = 0; ; offset += 1000) {
    const rows = await api(`${path}&limit=1000&offset=${offset}`);
    out = out.concat(rows);
    if (rows.length < 1000) return out;
  }
}

let books = [];
let shown = PAGE;

async function init() {
  try {
    const [rows, runs] = await Promise.all([
      loadAll("book_overview?select=*&order=book_id"),
      api("scrape_runs?select=id,started_at,status,books_scraped,simulated_changes&order=started_at.desc")
    ]);
    books = rows.map((b) => ({ ...b, current_price: num(b.current_price), last_price: num(b.last_price),
      price_change_pct: num(b.price_change_pct), inventory_value: num(b.inventory_value) }));

    const last = runs[0];
    $("status").textContent = last ? `Last run: ${new Date(last.started_at).toLocaleString("en-GB")} · ${last.status}` : "No runs yet";
    renderStats(runs);
    renderAbc();
    fillCategories();
    render();
  } catch (err) {
    $("status").textContent = "Offline";
    $("error").hidden = false;
    $("error").textContent = `Could not load data: ${err.message}. (Free Supabase projects pause after a week without use - restore it in the Supabase dashboard.)`;
  }
}

function renderStats(runs) {
  $("s-books").textContent = books.length;
  $("s-cats").textContent = new Set(books.map((b) => b.category)).size;
  $("s-runs").textContent = runs.length;
  $("s-up").textContent = books.filter((b) => b.price_trend === "up").length;
  $("s-down").textContent = books.filter((b) => b.price_trend === "down").length;
  $("s-value").textContent = gbp0.format(books.reduce((s, b) => s + (b.inventory_value || 0), 0));
  $("sim-note").hidden = !books.some((b) => b.is_simulated);
}

function renderAbc() {
  const total = books.reduce((s, b) => s + (b.inventory_value || 0), 0) || 1;
  const cls = ["A", "B", "C"].map((c) => {
    const list = books.filter((b) => b.abc_class === c);
    const value = list.reduce((s, b) => s + (b.inventory_value || 0), 0);
    return { c, n: list.length, value, share: value / total };
  });
  $("abc").innerHTML = `
    <div><h2>ABC analysis by inventory value</h2>
    <p>Inventory value = current price × stock. Sorted descending: A = first 80% of total value, B = next 15%, C = last 5%.</p></div>
    <div class="abc-bar">${cls.map((x) => `<span class="abc-${x.c}" style="flex:${x.share}">${x.c}</span>`).join("")}</div>
    <div class="abc-legend">${cls.map((x) => `<button data-abc="${x.c}"><b class="abc-${x.c}">${x.c}</b> ${x.n} books · ${Math.round(x.share * 100)}% of value · ${gbp0.format(x.value)}</button>`).join("")}</div>`;
  $("abc").querySelectorAll("[data-abc]").forEach((btn) => btn.addEventListener("click", () => {
    $("filters").abc.value = btn.dataset.abc; shown = PAGE; render();
  }));
}

function fillCategories() {
  const sel = $("filters").cat;
  [...new Set(books.map((b) => b.category))].sort().forEach((c) => sel.add(new Option(c, c)));
}

function filtered() {
  const f = $("filters");
  const q = f.q.value.trim().toLowerCase();
  const list = books.filter((b) =>
    (!q || b.title.toLowerCase().includes(q)) &&
    (!f.cat.value || b.category === f.cat.value) &&
    (!f.abc.value || b.abc_class === f.abc.value) &&
    (!f.trend.value || b.price_trend === f.trend.value));
  const sorters = {
    value: (a, b) => b.inventory_value - a.inventory_value,
    "price-desc": (a, b) => b.current_price - a.current_price,
    "price-asc": (a, b) => a.current_price - b.current_price,
    change: (a, b) => Math.abs(b.price_change_pct || 0) - Math.abs(a.price_change_pct || 0),
    rating: (a, b) => (b.rating || 0) - (a.rating || 0),
    title: (a, b) => a.title.localeCompare(b.title)
  };
  return list.sort(sorters[f.sort.value]);
}

function trendPill(b) {
  const sim = b.is_simulated ? `<span class="sim">Sim</span>` : "";
  if (b.price_trend === "up") return `<span class="pill up">▲ ${b.price_change_pct.toFixed(1)}%</span>${sim}`;
  if (b.price_trend === "down") return `<span class="pill down">▼ ${Math.abs(b.price_change_pct).toFixed(1)}%</span>${sim}`;
  return "";
}

function render() {
  const list = filtered();
  $("count").textContent = `${list.length} books`;
  $("grid").innerHTML = list.slice(0, shown).map((b) => `
    <article class="book" data-id="${Number(b.book_id)}" tabindex="0">
      <div class="cover"><img src="${esc(safeUrl(b.image_url))}" alt="" loading="lazy"><span class="badge abc-${esc(b.abc_class)}">${esc(b.abc_class)}</span></div>
      <h3>${esc(b.title)}</h3>
      <p class="meta">${esc(b.category)} · <span class="stars">${stars(b.rating)}</span></p>
      <p class="price">${gbp.format(b.current_price)} ${b.last_price !== null && b.last_price !== b.current_price ? `<s>${gbp.format(b.last_price)}</s>` : ""}</p>
      <p>${trendPill(b)}</p>
    </article>`).join("") || `<p class="count">No books match these filters.</p>`;
  $("more").hidden = list.length <= shown;
}

async function openDetail(id) {
  const b = books.find((x) => x.book_id === id);
  const dlg = $("detail");
  dlg.innerHTML = `<p>Loading …</p>`;
  dlg.showModal();
  try {
    const [extra] = await api(`books?select=description&id=eq.${id}`);
    const hist = await api(`price_snapshots?select=price,stock_count,is_simulated,scraped_at,run_id&book_id=eq.${id}&order=scraped_at`);
    dlg.innerHTML = `
      <button class="close" aria-label="Close">×</button>
      <div class="detail">
        <img src="${esc(safeUrl(b.image_url))}" alt="">
        <div>
          <p class="meta">${esc(b.category)} · UPC ${esc(b.upc)}</p>
          <h2>${esc(b.title)}</h2>
          <p class="stars big">${stars(b.rating)}</p>
          <p class="price big">${gbp.format(b.current_price)} ${trendPill(b)}</p>
          <dl class="facts">
            <div><dt>Last price</dt><dd>${b.last_price !== null ? gbp.format(b.last_price) : "–"}</dd></div>
            <div><dt>Stock</dt><dd>${b.stock_count}</dd></div>
            <div><dt>Inventory value</dt><dd>${gbp.format(b.inventory_value)}</dd></div>
            <div><dt>ABC class</dt><dd>${esc(b.abc_class)}</dd></div>
          </dl>
        </div>
      </div>
      <h3>Price history</h3>
      ${chart(hist)}
      <table class="hist"><thead><tr><th>Scraped</th><th>Run</th><th>Price</th><th>Stock</th></tr></thead><tbody>
        ${hist.map((h) => `<tr><td>${new Date(h.scraped_at).toLocaleString("en-GB")}</td><td><code>${esc(h.run_id)}</code></td>
          <td>${gbp.format(h.price)} ${h.is_simulated ? `<span class="sim">Sim</span>` : ""}</td><td>${h.stock_count}</td></tr>`).join("")}
      </tbody></table>
      ${extra?.description ? `<h3>Description</h3><p class="desc">${esc(extra.description)}</p>` : ""}
      <p><a href="${esc(safeUrl(b.product_url))}" target="_blank" rel="noopener">View on books.toscrape.com ↗</a></p>`;
    dlg.querySelector(".close").addEventListener("click", () => dlg.close());
  } catch (err) {
    dlg.innerHTML = `<p class="error">${esc(err.message)}</p>`;
  }
}

// small inline SVG line chart, no library needed
function chart(hist) {
  if (hist.length < 2) return `<p class="meta">Only one snapshot so far - the chart appears after the next run.</p>`;
  const W = 560, H = 140, P = 28;
  const prices = hist.map((h) => Number(h.price));
  const min = Math.min(...prices) * 0.97, max = Math.max(...prices) * 1.03;
  const x = (i) => P + (i * (W - 2 * P)) / (hist.length - 1);
  const y = (v) => H - P - ((v - min) / (max - min || 1)) * (H - 2 * P);
  const pts = prices.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Price history">
    <polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2"/>
    ${prices.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="4"/><text x="${x(i)}" y="${y(v) - 9}" text-anchor="middle">${gbp.format(v)}</text>`).join("")}
  </svg>`;
}

$("filters").addEventListener("input", () => { shown = PAGE; render(); });
$("more").addEventListener("click", () => { shown += PAGE; render(); });
$("grid").addEventListener("click", (e) => { const el = e.target.closest(".book"); if (el) openDetail(Number(el.dataset.id)); });
$("grid").addEventListener("keydown", (e) => { const el = e.target.closest(".book"); if (el && e.key === "Enter") openDetail(Number(el.dataset.id)); });
$("detail").addEventListener("click", (e) => { if (e.target === $("detail")) $("detail").close(); });
init();
