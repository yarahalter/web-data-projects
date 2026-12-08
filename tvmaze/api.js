// Thin client for the public TVmaze API (https://www.tvmaze.com/api).
// No API key needed. TVmaze allows ~20 calls per 10 seconds per IP, so
// responses are cached in memory and in sessionStorage, and a 429 is retried once.
const TVMAZE = "https://api.tvmaze.com";

const cache = new Map();

async function tvmaze(path) {
  if (cache.has(path)) return cache.get(path);
  try {
    const stored = sessionStorage.getItem("tvm:" + path);
    if (stored) { const data = JSON.parse(stored); cache.set(path, data); return data; }
  } catch { /* sessionStorage unavailable */ }

  let res = await fetch(TVMAZE + path);
  if (res.status === 429) {                       // rate limited: wait and retry once
    await new Promise((r) => setTimeout(r, 2000));
    res = await fetch(TVMAZE + path);
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`TVmaze answered HTTP ${res.status}`);

  const data = await res.json();
  cache.set(path, data);
  try { sessionStorage.setItem("tvm:" + path, JSON.stringify(data)); } catch { /* quota full */ }
  return data;
}

const api = {
  search: (q) => tvmaze(`/search/shows?q=${encodeURIComponent(q)}`),
  show: (id) => tvmaze(`/shows/${id}?embed[]=cast&embed[]=seasons&embed[]=nextepisode`),
  episodes: (id) => tvmaze(`/shows/${id}/episodes`),
  schedule: (country, date) => tvmaze(`/schedule?country=${encodeURIComponent(country)}&date=${encodeURIComponent(date)}`)
};
