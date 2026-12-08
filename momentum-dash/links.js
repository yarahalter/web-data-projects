// Quick links panel (version 2), top left. Stored in chrome.storage under "links": [{id, title, url}]
let links = [];

// only http(s) links are allowed, so a saved link can never run code (e.g. "javascript:")
function normaliseUrl(raw) {
  const text = raw.trim();
  if (!text) return null;
  try {
    const url = new URL(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}

async function initLinks() {
  links = await store.get("links", []);
  $("links").hidden = !settings.showLinks;
  renderLinks();

  $("links-toggle").addEventListener("click", () => {
    const open = $("links-panel").hidden;
    $("links-panel").hidden = !open;
    $("links-toggle").setAttribute("aria-expanded", String(open));
    if (open) $("link-url").focus();
  });

  $("link-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const url = normaliseUrl($("link-url").value);
    if (!url) { $("link-error").textContent = "Please enter a valid web address."; return; }
    const title = $("link-title").value.trim() || new URL(url).hostname.replace(/^www\./, "");
    links.push({ id: Date.now(), title: title.slice(0, 40), url });
    $("link-url").value = ""; $("link-title").value = ""; $("link-error").textContent = "";
    await store.set("links", links);
    renderLinks();
  });
}

function renderLinks() {
  const list = $("link-list");
  list.replaceChildren();
  for (const l of links) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = l.url;            // already checked to be http(s)
    a.textContent = l.title;
    a.rel = "noopener";
    const del = document.createElement("button");
    del.className = "icon-btn";
    del.textContent = "×";
    del.setAttribute("aria-label", `Delete link ${l.title}`);
    del.addEventListener("click", async () => { links = links.filter((x) => x.id !== l.id); await store.set("links", links); renderLinks(); });
    li.append(a, del);
    list.append(li);
  }
  if (!links.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "No links yet.";
    list.append(li);
  }
}
