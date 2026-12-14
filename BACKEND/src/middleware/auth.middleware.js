import { verifyToken } from "../service/auth.service.js";
import { UnauthorizedError } from "../utils/errors.js";

// Both middlewares read "Authorization: Bearer <token>" and, if the token is
// valid, set req.user = { id } for the controller. If they throw, the request
// skips the controller and goes to errorHandler.

// Pulls the token out of "Bearer <token>", or returns null
const readToken = (req) => {
  const header = req.get("Authorization") || "";
  const [type, token] = header.split(" ");
  return type === "Bearer" && token ? token : null;
};

// For routes that need a login (e.g. GET /api/auth/me). No valid token means 401.
export const requireAuth = (req, res, next) => {
  const token = readToken(req);
  if (!token) {
    throw new UnauthorizedError("Please log in to continue.");
  }
  req.user = { id: verifyToken(token) };
  next();
};

// For routes that work with or without login (e.g. creating a link).
// No token: carry on as a guest. A bad or expired token still gets a 401,
// so the user knows to log in again instead of quietly creating guest links.
export const optionalAuth = (req, res, next) => {
  const token = readToken(req);
  if (token) {
    req.user = { id: verifyToken(token) };
  }
  next();
};
