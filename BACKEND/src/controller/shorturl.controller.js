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

// Custom names that would clash with our routes or just look confusing
const RESERVED_NAMES = ["api", "stats", "create", "admin", "login", "register"];

// POST /api/create   body: { url, customName?, expiresIn? }
export const createShortUrl = async (req, res) => {
  const { url, customName, expiresIn } = req.body ?? {};
  if (typeof url !== "string" || !url.trim()) {
    // Throw rather than responding here, so errorHandler formats every error the same way
    throw new BadRequestError("Please paste a link you want to shorten.");
  }

  // Add https:// if it's missing, otherwise res.redirect("google.com") would send
  // people to /google.com on our own server
  let fullUrl = url.trim();
  if (!/^https?:\/\//i.test(fullUrl)) {
    fullUrl = "https://" + fullUrl;
  }

  // Catches things like "hello world" or "google"
  if (!isValidUrl(fullUrl)) {
    throw new BadRequestError(
      `"${url.trim()}" doesn't look like a valid link. Try something like https://example.com`
    );
  }

  // Optional custom name like "my-insta". If empty we generate a random id.
  const name = validateCustomName(customName);

  // Optional expiry: "1h", "1d", "7d" or "30d". If empty the link never expires.
  const expiry = validateExpiresIn(expiresIn);

  // Linked to the user if logged in (optionalAuth sets req.user), otherwise a guest link
  const userId = req.user?.id;
  const { shortUrl, expiresAt, deleteToken } = userId
    ? await createShortUrlWithUser(fullUrl, userId, name, expiry)
    : await createShortUrlWithoutUser(fullUrl, name, expiry);

  // Same { success, ... } shape as error responses, so the frontend can always check `success` first
  res.status(201).json({
    success: true,
    shortUrl: process.env.APP_URL + shortUrl,
    originalUrl: fullUrl,
    expiresAt,
    // This is the only time the delete token is sent. The frontend has to keep it
    // if the user wants to delete a guest link later.
    deleteToken,
  });
}

// DELETE /api/links/:id
// Allowed if you're logged in as the link's creator, or you send its delete token
// in the X-Delete-Token header (that's how guest links get deleted).
export const deleteShortUrlController = async (req, res) => {
  // The token goes in a header rather than the URL, since URLs end up in logs and browser history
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

// GET /:id   redirect to the original URL
export const redirectToOriginalUrl = async (req, res) => {
  const { id } = req.params;
  const fullUrl = await getOriginalUrl(id, {
    userAgent: req.get("User-Agent"), // only used to tell mobile from desktop
    referrer: req.get("Referer"),     // HTTP really does spell it "Referer"
  });
  if (!fullUrl) {
    throw new NotFoundError("This short link doesn't exist. Please check that you copied it correctly.");
  }
  res.redirect(fullUrl);
}

// GET /api/stats/:id
export const getShortUrlStats = async (req, res) => {
  const stats = await getStats(req.params.id);
  if (!stats) {
    throw new NotFoundError("We couldn't find stats for this link. It may not exist.");
  }
  res.json({
    success: true,
    ...stats,
    shortUrl: process.env.APP_URL + stats.shortId,
  });
}

// GET /api/links/me   (requires login)
export const getMyLinks = async (req, res) => {
  const links = await getUserLinks(req.user.id);
  res.json({
    success: true,
    links: links.map((link) => ({ ...link, shortUrl: process.env.APP_URL + link.shortId })),
  });
}

// GET /api/links/:id/analytics?days=7&tz=Asia/Kolkata   (requires login, owner only)
const ANALYTICS_DAYS = [7, 30];
export const getLinkAnalyticsController = async (req, res) => {
  const days = Number(req.query.days ?? 7);
  if (!ANALYTICS_DAYS.includes(days)) {
    throw new BadRequestError("Please choose 7 or 30 days.");
  }

  // The browser sends its timezone so days line up with the user's local dates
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

// Intl throws a RangeError for unknown timezones, which is an easy way to validate them
const isValidTimezone = (tz) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return typeof tz === "string" && tz.length <= 64;
  } catch {
    return false;
  }
};

// Returns the expiry key, or undefined for "never"
const validateExpiresIn = (expiresIn) => {
  if (expiresIn === undefined || expiresIn === null || expiresIn === "" || expiresIn === "never") {
    return undefined;
  }
  // Object.hasOwn instead of `in`, which would also accept inherited keys like "toString"
  if (!Object.hasOwn(EXPIRY_OPTIONS, expiresIn)) {
    throw new BadRequestError("Please choose a valid expiry: 1 hour, 1 day, 7 days, 30 days, or never.");
  }
  return expiresIn;
};

// Only checks the format here. Whether the name is already taken is checked in
// the service, since that needs the database.
// Returns the cleaned name, or undefined if none was given.
const validateCustomName = (customName) => {
  if (customName === undefined || customName === null || customName === "") return undefined;

  if (typeof customName !== "string") {
    throw new BadRequestError("The custom name must be text.");
  }

  const name = customName.trim().toLowerCase();
  if (!name) return undefined;

  if (name.length < 3 || name.length > 30) {
    throw new BadRequestError("Custom names must be between 3 and 30 characters long.");
  }
  // Only lowercase letters, digits, - and _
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

// new URL() throws on invalid input. We also want a dot in the hostname
// ("google.com", not "google"), except for localhost.
const isValidUrl = (text) => {
  try {
    const { hostname } = new URL(text);
    return hostname.includes(".") || hostname === "localhost";
  } catch {
    return false;
  }
};
