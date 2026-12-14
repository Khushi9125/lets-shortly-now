import { generateNanoId, hashToken, tokenMatchesHash } from "../utils/helper.js";
import {
  saveShortUrl,
  findUrlfromShortUrl,
  findUrlWithDeleteToken,
  findUrlsByUser,
  incrementClicks,
  deleteShortUrl,
} from "../dao/shorturl.dao.js";
import { saveClick, deleteClicksFor, getClickAnalytics } from "../dao/click.dao.js";
import { ConflictError, ForbiddenError, GoneError } from "../utils/errors.js";

// Allowed expiry choices → how many milliseconds each one lasts.
// Exported so the controller can check the user picked one of these.
const HOUR = 60 * 60 * 1000;
export const EXPIRY_OPTIONS = {
  "1h": HOUR,
  "1d": 24 * HOUR,
  "7d": 7 * 24 * HOUR,
  "30d": 30 * 24 * HOUR,
};

// Decide which short id to use:
//  - custom name given → use it, but only if nobody has it yet
//  - no custom name    → generate a random 7-character id
// This is a BUSINESS RULE ("names must be unique"), so it lives in the service.
const pickShortId = async (customName) => {
  if (!customName) return generateNanoId(7);

  const existing = await findUrlfromShortUrl(customName);
  if (existing) {
    throw new ConflictError(`"${customName}" is already taken. Please try a different name.`);
  }
  return customName;
};

// Shared by both create functions below.
// Returns { shortUrl, expiresAt, deleteToken }. deleteToken is the REAL secret:
// it's returned ONCE, to the creator, and only its hash is saved.
const create = async (url, userId, customName, expiresIn) => {
  const shortUrl = await pickShortId(customName);

  // Date.now() = current time in milliseconds → add the chosen duration
  const expiresAt = expiresIn ? new Date(Date.now() + EXPIRY_OPTIONS[expiresIn]) : null;

  const deleteToken = generateNanoId(32);
  await saveShortUrl(shortUrl, url, userId, {
    expiresAt,
    deleteTokenHash: hashToken(deleteToken),
  });

  return { shortUrl, expiresAt, deleteToken };
};

export const createShortUrlWithoutUser = async (url, customName, expiresIn) => {
  return create(url, undefined, customName, expiresIn);
}

export const createShortUrlWithUser = async (url, userId, customName, expiresIn) => {
  return create(url, userId, customName, expiresIn);
}

// true if the link has an expiry date and it's in the past
const isExpired = (url) => url.expiresAt !== null && url.expiresAt !== undefined && url.expiresAt <= new Date();

// "Mozilla/5.0 (iPhone; ...)" → "mobile". Rough, but good enough for a chart.
const detectDevice = (userAgent = "") =>
  /Mobi|Android|iPhone|iPad|iPod/i.test(userAgent) ? "mobile" : "desktop";

// "https://www.instagram.com/p/abc" → "instagram.com". Missing → "Direct".
const referrerSite = (referrer) => {
  try {
    return new URL(referrer).hostname.replace(/^www\./, "");
  } catch {
    return "Direct"; // no referrer (typed, QR code, many apps) or not a valid URL
  }
};

// Returns the original URL for a short id, or null if not found. Counts the click.
// Throws GoneError if it has expired (MongoDB's TTL cleanup may not have run yet).
// visit = { userAgent, referrer } from the request headers (both optional)
export const getOriginalUrl = async (shortUrl, visit = {}) => {
  const url = await findUrlfromShortUrl(shortUrl);
  if (!url) return null;
  if (isExpired(url)) throw new GoneError();
  await incrementClicks(shortUrl);

  // Save the click for analytics. No `await`: the visitor shouldn't wait for
  // this before being redirected. If saving fails, we only log it, because a
  // broken chart is much better than a broken link.
  saveClick(shortUrl, detectDevice(visit.userAgent), referrerSite(visit.referrer)).catch((err) =>
    console.error("Failed to save click:", err.message)
  );

  return url.full_url;
}

// ── Analytics ───────────────────────────────────────────────
// "YYYY-MM-DD" for a moment in time, in a given timezone.
// ("en-CA" is a trick: Canada's date format happens to be YYYY-MM-DD.)
const dayKey = (date, timezone) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);

// The last `days` days, oldest first: ["2026-12-08", ..., "2026-12-14"]
const lastDays = (days, timezone) => {
  const DAY = 24 * HOUR;
  const keys = new Set(); // Set = no duplicates (protects against clock-change days)
  for (let i = days - 1; i >= 0; i--) keys.add(dayKey(new Date(Date.now() - i * DAY), timezone));
  return [...keys];
};

// Clicks per day + devices + top websites for ONE link, for its OWNER only.
// Returns null if the link doesn't exist.
export const getLinkAnalytics = async (shortUrl, userId, days, timezone) => {
  const url = await findUrlfromShortUrl(shortUrl);
  if (!url) return null;

  // Only the person who made the link may see who's clicking it
  if (!url.user || url.user.toString() !== userId) {
    throw new ForbiddenError("You can only see analytics for links you created while logged in.");
  }

  const dayList = lastDays(days, timezone);
  // Start a day early for the rough filter; the exact cut uses dayList[0]
  const since = new Date(Date.now() - (days + 1) * 24 * HOUR);
  const { perDay, devices, referrers } = await getClickAnalytics(shortUrl, since, dayList[0], timezone);

  // MongoDB only returns days that HAVE clicks. A chart needs every day,
  // so fill the gaps with 0: { "2026-12-14": 5 } → [..., { date, count: 0 }, { date, count: 5 }]
  const counts = Object.fromEntries(perDay.map((d) => [d._id, d.count]));
  const perDayFull = dayList.map((date) => ({ date, count: counts[date] ?? 0 }));

  return {
    shortId: url.short_url,
    days,
    totalInRange: perDayFull.reduce((sum, d) => sum + d.count, 0),
    totalAllTime: url.clicks,
    perDay: perDayFull,
    devices: devices.map((d) => ({ device: d._id, count: d.count })),
    referrers: referrers.map((r) => ({ site: r._id, count: r.count })),
  };
}

// The same shape getStats returns, for one link document
const toStats = (url) => ({
  shortId: url.short_url,
  originalUrl: url.full_url,
  clicks: url.clicks,
  createdAt: url.createdAt ?? null,   // older links were saved before timestamps existed
  expiresAt: url.expiresAt ?? null,
  expired: isExpired(url),
});

// Every link the user made, with its stats, in ONE database query
export const getUserLinks = async (userId) => {
  const urls = await findUrlsByUser(userId);
  return urls.map(toStats);
}

// Returns the stats for a short id, or null if not found.
// Unlike getOriginalUrl, this does NOT count a click: looking at stats isn't a visit.
export const getStats = async (shortUrl) => {
  const url = await findUrlfromShortUrl(shortUrl);
  if (!url) return null;
  return toStats(url);
}

// Deletes a link if the caller owns it (logged-in creator) OR has its delete key.
// Returns false if the link doesn't exist.
export const deleteLink = async (shortUrl, deleteToken, userId) => {
  const url = await findUrlWithDeleteToken(shortUrl);
  if (!url) return false;

  // url.user is an ObjectId, userId is a string → compare as strings
  const isOwner = Boolean(userId && url.user && url.user.toString() === userId);
  const hasKey = Boolean(deleteToken && url.deleteToken && tokenMatchesHash(deleteToken, url.deleteToken));

  if (!isOwner && !hasKey) {
    if (!url.user && !url.deleteToken) {
      // Old links have no owner and no key, so nobody can delete them via the API
      throw new ForbiddenError("This link was created before deleting was possible, so it can't be deleted.");
    }
    throw new ForbiddenError("You can only delete links you created.");
  }

  await deleteShortUrl(shortUrl);
  await deleteClicksFor(shortUrl); // its click history goes too
  return true;
}
