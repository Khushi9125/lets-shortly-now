import { request } from "./shorturl.js";

// POST /api/auth/register, returns { success, user, token }
export function register(name, email, password) {
  return request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });
}

// POST /api/auth/login, returns { success, user, token }
export function login(email, password) {
  return request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
}

// GET /api/auth/me, returns { success, user }. Relies on the saved token.
export function getMe() {
  return request("/api/auth/me");
}
