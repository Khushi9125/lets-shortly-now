import { nanoid } from "nanoid";
import crypto from "node:crypto";

export const generateNanoId = (length) => {
  return nanoid(length);
};

// One-way "fingerprint" of a secret. Same input → same hash, but you can't
// turn the hash back into the secret. We store the HASH, never the secret.
export const hashToken = (token) => {
  return crypto.createHash("sha256").update(token).digest("hex");
};

// Compare a secret with a stored hash safely.
// timingSafeEqual takes the same time whether the first or last character
// differs, so attackers can't guess the secret by measuring response times.
export const tokenMatchesHash = (token, storedHash) => {
  if (typeof token !== "string" || typeof storedHash !== "string") return false;
  const a = Buffer.from(hashToken(token), "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
