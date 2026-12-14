import { TooManyRequestsError } from "../utils/errors.js";

// Simple fixed-window rate limiter, keyed by IP.
// Each IP gets { count, resetAt }. When the window is over (or it's the first
// request) we start a new window; otherwise we bump the count. Going over `max`
// gives a 429.
//
// Counts live in memory, so they reset on restart and aren't shared between
// server instances. Fine for a single server; with several we'd need something
// like Redis. express-rate-limit does the same thing with more options.

/**
 * Creates a rate-limit middleware.
 * @param {object} options
 * @param {number} options.windowMs  length of one window, in milliseconds
 * @param {number} options.max       requests allowed per window
 * @param {string} options.message   message for the 429 response
 */
export const rateLimit = ({ windowMs, max, message }) => {
  // One map per limiter, so login attempts and link creation are counted separately
  const hits = new Map();

  // Clear out expired entries every minute so the map doesn't grow forever.
  // unref() means this timer alone won't keep the process alive.
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(key);
    }
  }, 60 * 1000).unref();

  return (req, res, next) => {
    // Behind a proxy we'll need app.set("trust proxy", 1) in app.js,
    // otherwise req.ip is the proxy's IP for everyone.
    const key = req.ip;
    const now = Date.now();

    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;

    // Standard rate limit headers so clients can see where they stand
    const secondsLeft = Math.ceil((entry.resetAt - now) / 1000);
    res.set("RateLimit-Limit", String(max));
    res.set("RateLimit-Remaining", String(Math.max(max - entry.count, 0)));
    res.set("RateLimit-Reset", String(secondsLeft));

    if (entry.count > max) {
      res.set("Retry-After", String(secondsLeft));
      throw new TooManyRequestsError(`${message} Please try again in ${formatWait(secondsLeft)}.`);
    }
    next();
  };
};

// e.g. 45 gives "45 seconds", 600 gives "10 minutes"
const formatWait = (seconds) => {
  if (seconds < 60) return `${seconds} second${seconds === 1 ? "" : "s"}`;
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} minute${minutes === 1 ? "" : "s"}`;
};

const MINUTE = 60 * 1000;

// Slows down password guessing
export const loginLimiter = rateLimit({
  windowMs: 15 * MINUTE,
  max: 10,
  message: "Too many login attempts.",
});

// Stops bulk fake signups
export const registerLimiter = rateLimit({
  windowMs: 60 * MINUTE,
  max: 5,
  message: "Too many accounts created from your network.",
});

// Stops bots spamming the database with links
export const createLinkLimiter = rateLimit({
  windowMs: 1 * MINUTE,
  max: 20,
  message: "You're creating links too fast.",
});
