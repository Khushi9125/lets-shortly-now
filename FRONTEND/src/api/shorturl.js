// ─────────────────────────────────────────────────────────────
// The ONLY file that talks to the backend.
// Components never call fetch() directly; they call these functions.
// (Same idea as the DAO layer in the backend: one place for one job.)
// ─────────────────────────────────────────────────────────────

// Vite reads this from FRONTEND/.env. Only variables starting with
// VITE_ are given to the browser code (so secrets can't leak by accident).
export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

// ── Login token ──────────────────────────────────────────────
// After login the backend gives us a JWT. We keep it in localStorage so you
// stay logged in after a page refresh, and send it with every request.
const TOKEN_KEY = "authToken";
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const saveToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

// Shared helper: every API call goes through here, so error handling
// is written ONCE instead of copied into each function (DRY: Don't Repeat Yourself).
export async function request(path, options = {}) {
  // If logged in, add "Authorization: Bearer <token>" so the backend knows who we are.
  const token = getToken();
  const headers = { ...options.headers };
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch {
    // fetch() only throws when the request couldn't be sent at all:
    // backend not running, no internet, or blocked by CORS.
    throw new Error("Can't reach the server. Is the backend running on " + API_URL + "?");
  }

  // Our backend ALWAYS replies with JSON: { success, ... }
  const data = await response.json();

  // ⚠️ fetch() does NOT throw on 400/404/500. We must check ourselves.
  if (!data.success) {
    const error = new Error(data.message); // the friendly message from your errorHandler
    error.status = response.status;        // e.g. 401 → App knows the login has expired
    throw error;
  }

  return data;
}

// POST /api/create → { success, shortUrl, originalUrl, expiresAt, deleteToken }
// customName is optional: leave it empty for a random id.
// expiresIn is optional: "1h" | "1d" | "7d" | "30d", or "" for never.
export function createShortUrl(url, customName, expiresIn) {
  return request("/api/create", {
    method: "POST",
    headers: { "Content-Type": "application/json" },      // tells Express "body is JSON"
    body: JSON.stringify({ url, customName, expiresIn }),  // object → JSON text
  });
}

// DELETE /api/links/:id → { success, message }
// The secret goes in a header (not the URL), matching what the backend expects.
// deleteToken is optional: if you're logged in and own the link, your login is enough.
export function deleteShortUrl(shortId, deleteToken) {
  return request(`/api/links/${encodeURIComponent(shortId)}`, {
    method: "DELETE",
    // Only send the header if we have a key (otherwise it would send the text "undefined")
    headers: deleteToken ? { "X-Delete-Token": deleteToken } : {},
  });
}

// GET /api/links/:id/analytics → { success, perDay: [{ date, count }], devices, referrers, ... }
// days = 7 or 30. tz = the browser's timezone, so "today" means YOUR today.
export function getAnalytics(shortId, days, tz) {
  const query = new URLSearchParams({ days, tz }); // → "days=7&tz=Asia%2FKolkata" (safely encoded)
  return request(`/api/links/${encodeURIComponent(shortId)}/analytics?${query}`);
}

// GET /api/links/me → { success, links: [...] }   (needs login)
export function getMyLinks() {
  return request("/api/links/me");
}

// GET /api/stats/:id → { success, shortId, shortUrl, originalUrl, clicks, expiresAt, expired }
export function getStats(shortId) {
  // encodeURIComponent makes any text safe to put inside a URL
  return request(`/api/stats/${encodeURIComponent(shortId)}`);
}

// "http://localhost:3000/my-insta" → "my-insta"
export function getShortId(shortUrl) {
  return shortUrl.split("/").pop();
}
