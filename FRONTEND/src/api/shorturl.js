// All backend calls live in this file. Components use these functions
// instead of calling fetch directly (same idea as the DAO layer on the backend).

// Comes from FRONTEND/.env. Vite only exposes VITE_-prefixed variables to
// browser code, so other values in .env don't end up in the bundle.
export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

// Login token. The backend returns a JWT on login; we keep it in localStorage
// so the session survives a refresh, and attach it to every request.
// Only the token is stored. User details are fetched again with getMe().
const TOKEN_KEY = "authToken";
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const saveToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

// Every API call goes through this helper so the auth header and error
// handling are written in one place.
export async function request(path, options = {}) {
  // Send the token as a Bearer header when we have one.
  const token = getToken();
  const headers = { ...options.headers };
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch {
    // fetch only throws when the request can't be sent at all, e.g. the
    // backend is down, there's no network, or CORS blocked it.
    throw new Error("Can't reach the server. Is the backend running on " + API_URL + "?");
  }

  // The backend always replies with JSON shaped like { success, ... }.
  const data = await response.json();

  // fetch only rejects on network failures, so 4xx/5xx responses have to be checked here.
  if (!data.success) {
    const error = new Error(data.message); // message from the backend's errorHandler
    error.status = response.status;        // lets App spot a 401 (expired login)
    throw error;
  }

  return data;
}

// POST /api/create, returns { success, shortUrl, originalUrl, expiresAt, deleteToken }.
// customName is optional (empty means a random id).
// expiresIn is "1h", "1d", "7d", "30d", or "" for no expiry.
export function createShortUrl(url, customName, expiresIn) {
  return request("/api/create", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, customName, expiresIn }),
  });
}

// DELETE /api/links/:id, returns { success, message }.
// The delete token goes in a header rather than the URL, which is what the backend expects.
// It's optional when logged in, since owning the link is enough.
export function deleteShortUrl(shortId, deleteToken) {
  return request(`/api/links/${encodeURIComponent(shortId)}`, {
    method: "DELETE",
    // Skip the header when there's no token, otherwise it would send the string "undefined".
    headers: deleteToken ? { "X-Delete-Token": deleteToken } : {},
  });
}

// GET /api/links/:id/analytics, returns { success, perDay: [{ date, count }], devices, referrers, ... }.
// days is 7 or 30. tz is the browser's timezone so the backend groups clicks
// by the user's local days, not the server's.
export function getAnalytics(shortId, days, tz) {
  const query = new URLSearchParams({ days, tz }); // e.g. "days=7&tz=Asia%2FKolkata", encoded for us
  return request(`/api/links/${encodeURIComponent(shortId)}/analytics?${query}`);
}

// GET /api/links/me, returns { success, links: [...] }. Requires login.
export function getMyLinks() {
  return request("/api/links/me");
}

// GET /api/stats/:id, returns { success, shortId, shortUrl, originalUrl, clicks, expiresAt, expired }
export function getStats(shortId) {
  return request(`/api/stats/${encodeURIComponent(shortId)}`);
}

// Last path segment of a short URL, e.g. "http://localhost:3000/my-insta" gives "my-insta".
export function getShortId(shortUrl) {
  return shortUrl.split("/").pop();
}
