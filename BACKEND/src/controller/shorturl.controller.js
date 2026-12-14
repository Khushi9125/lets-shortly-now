import {
  createShortUrlWithoutUser,
  createShortUrlWithUser,
  getOriginalUrl,
  getStats,
  getUserLinks,
  getLinkAnalytics,
  deleteLink,
  EXPIRY_OPTIONS,
} from "../service/shorturl.service.js";
import { BadRequestError, NotFoundError, UnauthorizedError } from "../utils/errors.js";

// Names that would clash with our own routes or look confusing
const RESERVED_NAMES = ["api", "stats", "create", "admin", "login", "register"];

export const createShortUrl = async (req, res) => {
  const { url, customName, expiresIn } = req.body ?? {};
  if (typeof url !== "string" || !url.trim()) {
    // Throw instead of res.status(400).send(...): the errorHandler formats it
    throw new BadRequestError("Please paste a link you want to shorten.");
  }

  // Add https:// if missing, otherwise res.redirect("google.com") goes to /google.com on our own server
  let fullUrl = url.trim();
  if (!/^https?:\/\//i.test(fullUrl)) {
    fullUrl = "https://" + fullUrl;
  }

  // Check it's a real-looking web address (catches typos like "hello world" or "google")
  if (!isValidUrl(fullUrl)) {
    throw new BadRequestError(
      `"${url.trim()}" doesn't look like a valid link. Try something like https://example.com`
    );
  }

  // Optional custom name (e.g. "my-insta"). Empty → a random id is used instead.
  const name = validateCustomName(customName);

  // Optional expiry: "1h" | "1d" | "7d" | "30d". Empty → never expires.
  const expiry = validateExpiresIn(expiresIn);

  // Create ONE short URL: linked to the user if logged in, otherwise anonymous
  const userId = req.user?.id; // set by optionalAuth when a valid login token is sent
  const { shortUrl, expiresAt, deleteToken } = userId
    ? await createShortUrlWithUser(fullUrl, userId, name, expiry)
    : await createShortUrlWithoutUser(fullUrl, name, expiry);

  // 201 = "Created": the right status when something new was saved.
  // Same shape as errors ({ success, ... }) so the frontend can always check `success` first.
  res.status(201).json({
    success: true,
    shortUrl: process.env.APP_URL + shortUrl,
    originalUrl: fullUrl,
    expiresAt,
    // The ONLY time this secret is ever sent. The frontend must keep it to delete the link later.
    deleteToken,
  });
}

// DELETE /api/links/:id
// Two ways to prove it's your link:
//   1. You're logged in and you made it      (Authorization: Bearer <token>)
//   2. You have its delete key               (X-Delete-Token: <secret>), for guest links
export const deleteShortUrlController = async (req, res) => {
  // Secrets go in a HEADER, not the URL: URLs end up in logs and browser history.
  const token = req.get("X-Delete-Token");
  const userId = req.user?.id;
  if (!token && !userId) {
    throw new UnauthorizedError("Please log in, or use the link's delete key, to delete it.");
  }

  const deleted = await deleteLink(req.params.id, token, userId);
  if (!deleted) {
    throw new NotFoundError("This link doesn't exist. It may already have been deleted.");
  }
  res.json({ success: true, message: "Link deleted." });
}

export const redirectToOriginalUrl = async (req, res) => {
  const { id } = req.params;
  const fullUrl = await getOriginalUrl(id, {
    userAgent: req.get("User-Agent"), // which browser/phone (we only keep "mobile"/"desktop")
    referrer: req.get("Referer"),     // which website the click came from (yes, HTTP spells it "Referer")
  });
  if (!fullUrl) {
    throw new NotFoundError("This short link doesn't exist. Please check that you copied it correctly.");
  }
  res.redirect(fullUrl);
}

// GET /api/stats/:id → { success, shortId, shortUrl, originalUrl, clicks }
export const getShortUrlStats = async (req, res) => {
  const stats = await getStats(req.params.id);
  if (!stats) {
    throw new NotFoundError("We couldn't find stats for this link. It may not exist.");
  }
  res.json({
    success: true,
    ...stats,                                        // shortId, originalUrl, clicks
    shortUrl: process.env.APP_URL + stats.shortId,
  });
}

// GET /api/links/me   (needs login: requireAuth runs first and sets req.user)
// → { success, links: [{ shortId, shortUrl, originalUrl, clicks, createdAt, expiresAt, expired }] }
export const getMyLinks = async (req, res) => {
  const links = await getUserLinks(req.user.id);
  res.json({
    success: true,
    links: links.map((link) => ({ ...link, shortUrl: process.env.APP_URL + link.shortId })),
  });
}

// GET /api/links/:id/analytics?days=7&tz=Asia/Kolkata   (needs login, owner only)
const ANALYTICS_DAYS = [7, 30];
export const getLinkAnalyticsController = async (req, res) => {
  const days = Number(req.query.days ?? 7);
  if (!ANALYTICS_DAYS.includes(days)) {
    throw new BadRequestError("Please choose 7 or 30 days.");
  }

  // The browser sends its timezone so "today" means the user's today
  const timezone = req.query.tz || "UTC";
  if (!isValidTimezone(timezone)) {
    throw new BadRequestError("That timezone isn't valid.");
  }

  const analytics = await getLinkAnalytics(req.params.id, req.user.id, days, timezone);
  if (!analytics) {
    throw new NotFoundError("This link doesn't exist. It may have been deleted or expired.");
  }
  res.json({ success: true, ...analytics });
}

// Intl throws a RangeError for unknown timezones like "Mars/Base"
const isValidTimezone = (tz) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return typeof tz === "string" && tz.length <= 64;
  } catch {
    return false;
  }
};

// Checks the expiry is one of the allowed choices. Returns it, or undefined for "never".
const validateExpiresIn = (expiresIn) => {
  if (expiresIn === undefined || expiresIn === null || expiresIn === "" || expiresIn === "never") {
    return undefined;
  }
  // Object.hasOwn checks the key really belongs to EXPIRY_OPTIONS
  // (a plain `in` check would also accept built-in names like "toString")
  if (!Object.hasOwn(EXPIRY_OPTIONS, expiresIn)) {
    throw new BadRequestError("Please choose a valid expiry: 1 hour, 1 day, 7 days, 30 days, or never.");
  }
  return expiresIn;
};

// Checks the custom name's FORMAT (is it allowed?). Whether it's already
// TAKEN is checked later in the service, because that needs the database.
// Returns the cleaned name, or undefined if none was given.
const validateCustomName = (customName) => {
  if (customName === undefined || customName === null || customName === "") return undefined;

  if (typeof customName !== "string") {
    throw new BadRequestError("The custom name must be text.");
  }

  const name = customName.trim().toLowerCase(); // "My-Insta " → "my-insta"
  if (!name) return undefined;

  if (name.length < 3 || name.length > 30) {
    throw new BadRequestError("Custom names must be between 3 and 30 characters long.");
  }
  // ^ start, [a-z0-9_-] allowed characters, + one or more, $ end
  if (!/^[a-z0-9_-]+$/.test(name)) {
    throw new BadRequestError(
      "Custom names can only use letters, numbers, - and _ (no spaces or symbols)."
    );
  }
  if (RESERVED_NAMES.includes(name)) {
    throw new BadRequestError(`"${name}" is reserved. Please choose a different name.`);
  }
  return name;
};

// new URL() throws if the text isn't a valid address (e.g. it has spaces).
// We also require a dot in the domain ("google.com", not just "google").
const isValidUrl = (text) => {
  try {
    const { hostname } = new URL(text);
    return hostname.includes(".") || hostname === "localhost";
  } catch {
    return false;
  }
};
