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

// Allowed expiry options and their length in ms.
// Exported so the controller can validate the user's choice.
const HOUR = 60 * 60 * 1000;
export const EXPIRY_OPTIONS = {
  "1h": HOUR,
  "1d": 24 * HOUR,
  "7d": 7 * 24 * HOUR,
  "30d": 30 * 24 * HOUR,
};

// Uses the custom name if given (and not already taken), otherwise a random 7-char id.
// The uniqueness check needs the DB, so it lives here rather than in the controller.
const pickShortId = async (customName) => {
  if (!customName) return generateNanoId(7);

  const existing = await findUrlfromShortUrl(customName);
  if (existing) {
    throw new ConflictError(`"${customName}" is already taken. Please try a different name.`);
  }
  return customName;
};

// Shared by both create functions below.
// The plain deleteToken is returned once so the creator can keep it; we only save its hash.
const create = async (url, userId, customName, expiresIn) => {
  const shortUrl = await pickShortId(customName);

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

// True if the link has an expiry date that has passed
const isExpired = (url) => url.expiresAt !== null && url.expiresAt !== undefined && url.expiresAt <= new Date();

// Rough mobile/desktop guess from the user agent. Good enough for a chart.
const detectDevice = (userAgent = "") =>
  /Mobi|Android|iPhone|iPad|iPod/i.test(userAgent) ? "mobile" : "desktop";

// e.g. "https://www.instagram.com/p/abc" becomes "instagram.com"
const referrerSite = (referrer) => {
  try {
    return new URL(referrer).hostname.replace(/^www\./, "");
  } catch {
    return "Direct"; // no referrer (typed URL, QR code, most apps) or not a valid URL
  }
};

// Returns the original URL (or null if not found) and records the click.
// Throws GoneError if the link has expired but the TTL cleanup hasn't removed it yet.
// visit is { userAgent, referrer } from the request headers, both optional.
export const getOriginalUrl = async (shortUrl, visit = {}) => {
  const url = await findUrlfromShortUrl(shortUrl);
  if (!url) return null;
  if (isExpired(url)) throw new GoneError();
  await incrementClicks(shortUrl);

  // Not awaited on purpose: the redirect shouldn't wait on analytics. If saving
  // fails we just log it, since a missing data point is better than a broken link.
  saveClick(shortUrl, detectDevice(visit.userAgent), referrerSite(visit.referrer)).catch((err) =>
    console.error("Failed to save click:", err.message)
  );

  return url.full_url;
}

// YYYY-MM-DD for a date in the given timezone.
// The "en-CA" locale is used because it formats dates as YYYY-MM-DD.
const dayKey = (date, timezone) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);

// The last `days` days as YYYY-MM-DD strings, oldest first
const lastDays = (days, timezone) => {
  const DAY = 24 * HOUR;
  const keys = new Set(); // a Set so DST changes can't produce the same day twice
  for (let i = days - 1; i >= 0; i--) keys.add(dayKey(new Date(Date.now() - i * DAY), timezone));
  return [...keys];
};

// Clicks per day, devices and top referrers for one link. Only the owner can see this.
// Returns null if the link doesn't exist.
export const getLinkAnalytics = async (shortUrl, userId, days, timezone) => {
  const url = await findUrlfromShortUrl(shortUrl);
  if (!url) return null;

  if (!url.user || url.user.toString() !== userId) {
    throw new ForbiddenError("You can only see analytics for links you created while logged in.");
  }

  const dayList = lastDays(days, timezone);
  // Go back an extra day for the rough filter; the exact cutoff uses dayList[0]
  const since = new Date(Date.now() - (days + 1) * 24 * HOUR);
  const { perDay, devices, referrers } = await getClickAnalytics(shortUrl, since, dayList[0], timezone);

  // The aggregation only returns days that had clicks, so fill in the rest with 0
  // to give the chart a continuous range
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

// Shape returned by getStats and getUserLinks
const toStats = (url) => ({
  shortId: url.short_url,
  originalUrl: url.full_url,
  clicks: url.clicks,
  createdAt: url.createdAt ?? null,   // older links were saved before we added timestamps
  expiresAt: url.expiresAt ?? null,
  expired: isExpired(url),
});

// All of a user's links with their stats, in a single query
export const getUserLinks = async (userId) => {
  const urls = await findUrlsByUser(userId);
  return urls.map(toStats);
}

// Returns stats for a short id, or null if not found.
// Doesn't count as a click, unlike getOriginalUrl.
export const getStats = async (shortUrl) => {
  const url = await findUrlfromShortUrl(shortUrl);
  if (!url) return null;
  return toStats(url);
}

// Deletes a link if the caller is its logged-in creator or has its delete token.
// Returns false if the link doesn't exist.
export const deleteLink = async (shortUrl, deleteToken, userId) => {
  const url = await findUrlWithDeleteToken(shortUrl);
  if (!url) return false;

  // url.user is an ObjectId and userId is a string, so compare as strings
  const isOwner = Boolean(userId && url.user && url.user.toString() === userId);
  const hasKey = Boolean(deleteToken && url.deleteToken && tokenMatchesHash(deleteToken, url.deleteToken));

  if (!isOwner && !hasKey) {
    if (!url.user && !url.deleteToken) {
      // Old links have neither an owner nor a delete token, so there's no way to authorise deleting them
      throw new ForbiddenError("This link was created before deleting was possible, so it can't be deleted.");
    }
    throw new ForbiddenError("You can only delete links you created.");
  }

  await deleteShortUrl(shortUrl);
  await deleteClicksFor(shortUrl);
  return true;
}
