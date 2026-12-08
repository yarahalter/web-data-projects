// Small wrapper around chrome.storage.local.
// When the page is opened outside the extension (e.g. directly in a browser
// for testing), it falls back to localStorage so everything still works.
const store = (() => {
  const hasChrome = typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;

  async function get(key, fallback = null) {
    if (hasChrome) {
      const out = await chrome.storage.local.get(key);
      return out[key] ?? fallback; // missing or null -> fallback
    }
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : (JSON.parse(raw) ?? fallback);
    } catch {
      return fallback;
    }
  }

  async function set(key, value) {
    if (hasChrome) return chrome.storage.local.set({ [key]: value });
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ }
  }

  // remove keys completely (used by "Delete all my data")
  async function remove(keys) {
    if (hasChrome) return chrome.storage.local.remove(keys);
    try { keys.forEach((k) => localStorage.removeItem(k)); } catch { /* storage blocked */ }
  }

  return { get, set, remove };
})();
