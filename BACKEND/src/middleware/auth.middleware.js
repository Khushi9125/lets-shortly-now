import { verifyToken } from "../service/auth.service.js";
import { UnauthorizedError } from "../utils/errors.js";

// ─────────────────────────────────────────────────────────────
// MIDDLEWARE = a function that runs BEFORE the controller.
//   router.get("/me", requireAuth, me)
//                     ^^^^^^^^^^^ runs first. If it calls next(), `me` runs.
//                                 If it throws, the errorHandler answers instead.
//
// Both functions read the header:  Authorization: Bearer <token>
// and, if the token is valid, set req.user = { id }.
// Controllers then just use req.user?.id.
// ─────────────────────────────────────────────────────────────

// "Bearer abc.def.ghi" → "abc.def.ghi" (or null if there's no token)
const readToken = (req) => {
  const header = req.get("Authorization") || "";
  const [type, token] = header.split(" ");
  return type === "Bearer" && token ? token : null;
};

// For routes that NEED login (e.g. GET /api/auth/me). No valid token → 401.
export const requireAuth = (req, res, next) => {
  const token = readToken(req);
  if (!token) {
    throw new UnauthorizedError("Please log in to continue.");
  }
  req.user = { id: verifyToken(token) };
  next();
};

// For routes that work BOTH ways (e.g. creating a link):
// logged in → req.user is set; not logged in → carry on as a guest.
// A bad or expired token still gives a 401, so the user knows to log in again
// instead of silently making "guest" links.
export const optionalAuth = (req, res, next) => {
  const token = readToken(req);
  if (token) {
    req.user = { id: verifyToken(token) };
  }
  next();
};
