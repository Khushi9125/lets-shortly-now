import { TooManyRequestsError } from "../utils/errors.js";

// ─────────────────────────────────────────────────────────────
// RATE LIMITING = "each visitor may do X at most N times per time window".
//
// How this one works ("fixed window" counting):
//   hits = Map { "1.2.3.4" → { count: 3, resetAt: 12:01:00 } }
//   Each request:
//     window over (or first visit) → start a new one: count = 1
//     otherwise                    → count + 1
//     count > max                  → 429 Too Many Requests
//
// It's stored in MEMORY, so it resets when the server restarts, and each
// server has its own count. That's fine for one server. With many servers
// you'd keep the counts in a shared store like Redis. (The popular
// "express-rate-limit" package works the same way, with extras.)
// ─────────────────────────────────────────────────────────────

/**
 * Creates a rate-limit middleware.
 * @param {object} options
 * @param {number} options.windowMs  how long one window lasts, in milliseconds
 * @param {number} options.max       how many requests are allowed per window
 * @param {string} options.message   the friendly 429 message
 */
export const rateLimit = ({ windowMs, max, message }) => {
  // Each limiter gets its OWN map, so login attempts and link creation are counted separately
  const hits = new Map();

  // Every minute, forget visitors whose window has ended, so the map doesn't
  // grow forever. .unref() = "don't keep Node running just for this timer".
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(key);
    }
  }, 60 * 1000).unref();

  return (req, res, next) => {
    // req.ip = the visitor's IP address. (Once online behind a proxy, add
    // app.set("trust proxy", 1) in app.js, or every visitor looks like the proxy.)
    const key = req.ip;
    const now = Date.now();

    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;

    // Standard headers, so well-behaved clients know their limits
    const secondsLeft = Math.ceil((entry.resetAt - now) / 1000);
    res.set("RateLimit-Limit", String(max));
    res.set("RateLimit-Remaining", String(Math.max(max - entry.count, 0)));
    res.set("RateLimit-Reset", String(secondsLeft));

    if (entry.count > max) {
      res.set("Retry-After", String(secondsLeft)); // "try again in N seconds"
      throw new TooManyRequestsError(`${message} Please try again in ${formatWait(secondsLeft)}.`);
    }
    next();
  };
};

// 45 → "45 seconds", 600 → "10 minutes"
const formatWait = (seconds) => {
  if (seconds < 60) return `${seconds} second${seconds === 1 ? "" : "s"}`;
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} minute${minutes === 1 ? "" : "s"}`;
};

// ── The limits used by this app ───────────────────────────────
const MINUTE = 60 * 1000;

// Logging in: stops someone trying thousands of passwords
export const loginLimiter = rateLimit({
  windowMs: 15 * MINUTE,
  max: 10,
  message: "Too many login attempts.",
});

// Signing up: stops someone creating fake accounts in bulk
export const registerLimiter = rateLimit({
  windowMs: 60 * MINUTE,
  max: 5,
  message: "Too many accounts created from your network.",
});

// Creating links: stops spam bots filling your database
export const createLinkLimiter = rateLimit({
  windowMs: 1 * MINUTE,
  max: 20,
  message: "You're creating links too fast.",
});
