import { request } from "./shorturl.js";

// POST /api/auth/register → { success, user, token }
export function register(name, email, password) {
  return request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });
}

// POST /api/auth/login → { success, user, token }
export function login(email, password) {
  return request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
}

// GET /api/auth/me → { success, user }   (uses the saved token)
export function getMe() {
  return request("/api/auth/me");
}
